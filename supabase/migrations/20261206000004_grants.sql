-- Explicit privileges.
-- Newer Supabase projects don't auto-grant table/function privileges in `public` to
-- anon / authenticated / service_role ("secure by default" Data API). RLS decides WHICH rows;
-- these grants decide WHICH operations reach RLS at all. Grant the minimum each role needs.
-- Idempotent: safe to run on projects that still have the old default grants.

grant usage on schema public to anon, authenticated, service_role;

-- ── service_role (server only: cron, OAuth callbacks, account deletion). Bypasses RLS. ──
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant execute on function public.claim_due_reminders(int) to service_role;
grant execute on function public.claim_reminder_for_send(uuid, uuid) to service_role;
grant execute on function public.fail_stuck_reminders(interval) to service_role;
grant execute on function public.users_due_for_digest() to service_role;
grant execute on function public.mark_digest_sent(uuid, date) to service_role;
grant execute on function public.dashboard_stats() to authenticated, service_role;

-- ── authenticated (signed-in users). Only operations their RLS policies cover. ──
-- profiles: read own row; UPDATE is column-limited in 0001 (insert by trigger, delete by cascade).
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.clients to authenticated;
grant select, insert, update, delete on public.invoices to authenticated;
-- reminders: UPDATE is column-limited in 0001; no DELETE (cancel via status).
grant select, insert on public.reminders to authenticated;
grant select, insert on public.feedback to authenticated;
-- gmail_credentials, llm_calls: no grants to users (service role only).

-- ── anon: nothing. Every table is private to signed-in users. ──
revoke all on all tables in schema public from anon;
