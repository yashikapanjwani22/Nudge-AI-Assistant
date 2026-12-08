-- SYNTHETIC test cohort (Stage 10 rehearsal, scripts/cohort/).
--
-- Unlike DEMO DATA (is_demo), synthetic accounts are meant to be analysed: they flow
-- through the real code paths and into analytics, tagged `is_synthetic`, so every
-- report can show them on their own or filter them out.
--
-- Users can't set the flag: profiles UPDATE is column-limited (0001) and this column
-- isn't in that list. Only the service role (the cohort script) writes it.
alter table public.profiles add column if not exists is_synthetic boolean not null default false;
comment on column public.profiles.is_synthetic is
  'SYNTHETIC test account created by scripts/cohort. Never emailed; tagged in analytics.';

-- Synthetic accounts are never emailed. Their client addresses use the reserved .test
-- domain and they never connect Gmail; this also keeps them out of the daily digest.
create or replace function public.users_due_for_digest()
returns table (user_id uuid, local_date date, pending_count int)
language sql security definer set search_path = '' as $$
  select p.id, (now() at time zone p.timezone)::date, count(r.id)::int
    from public.profiles p
    join public.reminders r on r.user_id = p.id and r.status = 'pending_approval'
   where p.is_demo = false
     and p.is_synthetic = false
     and extract(hour from now() at time zone p.timezone) >= 8
     and (p.digest_last_sent_on is null or p.digest_last_sent_on < (now() at time zone p.timezone)::date)
   group by p.id, p.timezone;
$$;
