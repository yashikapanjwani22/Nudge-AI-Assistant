-- Nudge · server-side functions used by the cron job and the dashboard.

-- ───────────────────────── claim_due_reminders ─────────────────────────
-- Atomically moves due reminders from 'scheduled' to 'sending' and returns them.
-- FOR UPDATE SKIP LOCKED means two overlapping cron runs can never claim the same row.
-- After the claim, the caller moves each row to sent / failed / pending_approval.
create or replace function public.claim_due_reminders(p_limit int default 50)
returns setof public.reminders
language sql security definer set search_path = '' as $$
  update public.reminders r
     set status = 'sending', claimed_at = now()
   where r.id in (
     select r2.id
       from public.reminders r2
       join public.invoices i on i.id = r2.invoice_id
      where r2.status = 'scheduled'
        and r2.scheduled_for <= now()
        and i.status = 'unpaid'
      order by r2.scheduled_for
      limit greatest(1, least(p_limit, 200))
      for update of r2 skip locked
   )
  returning r.*;
$$;

-- Claims a single pending_approval reminder for an explicit user approval.
-- Returns the row only if this call won the transition.
create or replace function public.claim_reminder_for_send(p_reminder_id uuid, p_user_id uuid)
returns setof public.reminders
language sql security definer set search_path = '' as $$
  update public.reminders r
     set status = 'sending', claimed_at = now(), approved_at = now()
   where r.id = p_reminder_id
     and r.user_id = p_user_id
     and r.status in ('pending_approval', 'scheduled')
     and exists (select 1 from public.invoices i where i.id = r.invoice_id and i.status = 'unpaid')
  returning r.*;
$$;

-- Rows stuck in 'sending' (crash between claim and result) are marked failed, never retried,
-- so a send that may already have gone out can't be sent twice.
create or replace function public.fail_stuck_reminders(p_older_than interval default '15 minutes')
returns int
language sql security definer set search_path = '' as $$
  with upd as (
    update public.reminders
       set status = 'failed', error = 'stuck in sending; not retried to avoid duplicate send'
     where status = 'sending' and claimed_at < now() - p_older_than
    returning 1
  )
  select count(*)::int from upd;
$$;

-- ───────────────────────── users_due_for_digest ─────────────────────────
-- Users with ≥1 pending_approval reminder whose local time is ≥ 08:00 and who
-- haven't had a digest today (in their timezone).
create or replace function public.users_due_for_digest()
returns table (user_id uuid, local_date date, pending_count int)
language sql security definer set search_path = '' as $$
  select p.id, (now() at time zone p.timezone)::date, count(r.id)::int
    from public.profiles p
    join public.reminders r on r.user_id = p.id and r.status = 'pending_approval'
   where p.is_demo = false
     and extract(hour from now() at time zone p.timezone) >= 8
     and (p.digest_last_sent_on is null or p.digest_last_sent_on < (now() at time zone p.timezone)::date)
   group by p.id, p.timezone;
$$;

-- Marks the digest as sent only if nobody else did it first (idempotent).
create or replace function public.mark_digest_sent(p_user_id uuid, p_local_date date)
returns boolean
language sql security definer set search_path = '' as $$
  with upd as (
    update public.profiles
       set digest_last_sent_on = p_local_date
     where id = p_user_id
       and (digest_last_sent_on is null or digest_last_sent_on < p_local_date)
    returning 1
  )
  select exists (select 1 from upd);
$$;

-- Service-role only.
revoke all on function public.claim_due_reminders(int) from public, anon, authenticated;
revoke all on function public.claim_reminder_for_send(uuid, uuid) from public, anon, authenticated;
revoke all on function public.fail_stuck_reminders(interval) from public, anon, authenticated;
revoke all on function public.users_due_for_digest() from public, anon, authenticated;
revoke all on function public.mark_digest_sent(uuid, date) from public, anon, authenticated;

-- ───────────────────────── dashboard_stats (invoker, RLS applies) ─────────────────────────
create or replace function public.dashboard_stats()
returns table (
  currency char(3),
  outstanding numeric,
  overdue numeric,
  recovered numeric,
  unpaid_count int,
  overdue_count int,
  paid_count int,
  avg_days_late numeric
)
language sql stable security invoker set search_path = '' as $$
  with inv as (
    select i.*,
           exists (select 1 from public.reminders r where r.invoice_id = i.id and r.status = 'sent') as reminded
      from public.invoices i
     where i.user_id = (select auth.uid())
  )
  select inv.currency,
         coalesce(sum(amount) filter (where status = 'unpaid'), 0),
         coalesce(sum(amount) filter (where status = 'unpaid' and due_date < current_date), 0),
         coalesce(sum(amount) filter (where status = 'paid' and reminded), 0),
         (count(*) filter (where status = 'unpaid'))::int,
         (count(*) filter (where status = 'unpaid' and due_date < current_date))::int,
         (count(*) filter (where status = 'paid'))::int,
         round(avg(greatest(0, (paid_at::date - due_date))) filter (where status = 'paid'), 1)
    from inv
   group by inv.currency;
$$;

grant execute on function public.dashboard_stats() to authenticated;
