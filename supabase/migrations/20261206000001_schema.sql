-- Nudge · core schema
-- Every user-owned table has RLS enabled. Users can reach only their own rows.
-- Secrets (Gmail refresh tokens) live in a table with NO user policies, so only
-- the service role (server code) can read them.


-- ───────────────────────── enums ─────────────────────────
create type public.tone as enum ('friendly', 'balanced', 'firm');
create type public.approval_mode as enum ('review', 'auto');
create type public.invoice_status as enum ('unpaid', 'paid', 'cancelled');
create type public.invoice_source as enum ('pdf', 'manual', 'demo');
-- 'sending' is an internal claim state that makes every send happen at most once.
create type public.reminder_status as enum (
  'scheduled', 'pending_approval', 'sending', 'sent', 'skipped', 'cancelled', 'failed'
);
create type public.reminder_channel as enum ('gmail', 'manual');

-- ───────────────────────── helpers ─────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ───────────────────────── profiles ─────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  business_name text,
  timezone text not null default 'UTC',
  default_tone public.tone not null default 'balanced',
  approval_mode public.approval_mode not null default 'review',
  reminder_offsets int[] not null default '{0,7,14}',
  heads_up_enabled boolean not null default false,
  allow_pause_mention boolean not null default false,
  allow_late_fee_mention boolean not null default false,
  gmail_connected boolean not null default false,
  gmail_email text,
  baseline_invoices_per_month int check (baseline_invoices_per_month between 0 and 1000),
  baseline_days_late int check (baseline_days_late between 0 and 365),
  current_invoice_tool text check (char_length(current_invoice_tool) <= 60),
  onboarded_at timestamptz,
  digest_last_sent_on date,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint offsets_len check (array_length(reminder_offsets, 1) between 1 and 3),
  constraint auto_needs_gmail check (approval_mode = 'review' or gmail_connected)
);
comment on column public.profiles.reminder_offsets is 'Days relative to due date for steps 1..3 (the optional heads-up, step 0, is -3d).';

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── gmail credentials (service-role only) ─────────────────────────
create table public.gmail_credentials (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token_enc text not null, -- AES-256-GCM, base64(iv|tag|ciphertext)
  created_at timestamptz not null default now()
);

-- ───────────────────────── clients ─────────────────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  email text not null check (char_length(email) between 3 and 320),
  created_at timestamptz not null default now(),
  unique (user_id, email)
);

-- ───────────────────────── invoices ─────────────────────────
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  client_id uuid not null references public.clients (id) on delete cascade,
  invoice_number text not null check (char_length(invoice_number) between 1 and 64),
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  issue_date date,
  due_date date not null,
  payment_instructions text check (char_length(payment_instructions) <= 1000),
  status public.invoice_status not null default 'unpaid',
  paid_at timestamptz,
  nudge_helped boolean,
  source public.invoice_source not null,
  pdf_path text,
  extraction_confidence jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paid_has_date check (status <> 'paid' or paid_at is not null)
);

create index invoices_user_status_idx on public.invoices (user_id, status);
create index invoices_client_idx on public.invoices (client_id);

create trigger invoices_updated_at before update on public.invoices
  for each row execute function public.set_updated_at();

-- ───────────────────────── reminders ─────────────────────────
create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.invoices (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  step int not null check (step between 0 and 3), -- 0 = optional pre-due heads-up
  scheduled_for timestamptz not null,
  status public.reminder_status not null default 'scheduled',
  channel public.reminder_channel,
  subject text not null check (char_length(subject) <= 200),
  body text not null check (char_length(body) <= 5000),
  tone public.tone not null,
  ai_generated boolean not null default true,
  original_body text, -- AI draft as generated; used to compute edit distance
  edited boolean not null default false,
  edit_distance_pct int check (edit_distance_pct between 0 and 100),
  approved_at timestamptz,
  claimed_at timestamptz,
  sent_at timestamptz,
  error text,
  created_at timestamptz not null default now(),
  unique (invoice_id, step)
);

create index reminders_status_scheduled_idx on public.reminders (status, scheduled_for);
create index reminders_user_idx on public.reminders (user_id, status);

-- Marking an invoice paid or cancelled cancels any reminder not yet sent.
-- This lives in the database so no code path can forget it (guardrail: 0 reminders on paid invoices).
create or replace function public.cancel_reminders_on_close()
returns trigger language plpgsql as $$
begin
  if new.status <> 'unpaid' and old.status = 'unpaid' then
    update public.reminders
       set status = 'cancelled'
     where invoice_id = new.id
       and status in ('scheduled', 'pending_approval');
  end if;
  return new;
end $$;

create trigger invoices_close_cancels_reminders after update of status on public.invoices
  for each row execute function public.cancel_reminders_on_close();

-- ───────────────────────── feedback ─────────────────────────
create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  text text check (char_length(text) <= 2000),
  page text check (char_length(page) <= 200),
  created_at timestamptz not null default now()
);

-- ───────────────────────── LLM call log (service-role only) ─────────────────────────
create table public.llm_calls (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('extract', 'draft')),
  provider text not null,
  model text not null,
  latency_ms int not null,
  input_tokens int,
  output_tokens int,
  success boolean not null,
  error text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── RLS ─────────────────────────
alter table public.profiles enable row level security;
alter table public.gmail_credentials enable row level security; -- no policies = service role only
alter table public.clients enable row level security;
alter table public.invoices enable row level security;
alter table public.reminders enable row level security;
alter table public.feedback enable row level security;
alter table public.llm_calls enable row level security;          -- no policies = service role only

-- profiles: read and update own row (inserted by trigger, deleted via auth cascade)
create policy profiles_select_own on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Column-level grants: users can't flip server-managed columns (gmail_*, is_demo, digest_*).
-- (A column REVOKE does nothing while a table-level grant exists, so revoke the table, then grant columns.)
revoke update on public.profiles from authenticated, anon;
grant update (
  full_name, business_name, timezone, default_tone, approval_mode, reminder_offsets,
  heads_up_enabled, allow_pause_mention, allow_late_fee_mention,
  baseline_invoices_per_month, baseline_days_late, current_invoice_tool, onboarded_at
) on public.profiles to authenticated;

-- clients / invoices / feedback: full CRUD on own rows
create policy clients_own on public.clients for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy invoices_own on public.invoices for all to authenticated
  using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.clients c where c.id = client_id and c.user_id = (select auth.uid()))
  );

create policy feedback_insert_own on public.feedback for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy feedback_select_own on public.feedback for select to authenticated
  using (user_id = (select auth.uid()));

-- reminders: read own; write own, and only for an invoice the user owns.
create policy reminders_select_own on public.reminders for select to authenticated
  using (user_id = (select auth.uid()));
create policy reminders_write_own on public.reminders for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.invoices i where i.id = invoice_id and i.user_id = (select auth.uid()))
  );
create policy reminders_update_own on public.reminders for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- Users can't set delivery bookkeeping directly; the server does it via the service role.
revoke update on public.reminders from authenticated, anon;
grant update (subject, body, tone, edited, edit_distance_pct, status, channel, scheduled_for, approved_at)
  on public.reminders to authenticated;
