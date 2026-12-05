-- DEMO DATA must never mix into a user's real money figures (metrics-honesty rule).
-- Same function as in 0002, plus `source <> 'demo'`. Grants are unchanged by CREATE OR REPLACE.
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
       and i.source <> 'demo'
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
