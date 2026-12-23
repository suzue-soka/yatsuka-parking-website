-- Daily Park Direct check (owner, 2026-12-23 "+++", 06:00 JST).
-- The office PC reads Park Direct's 利用顧客 (customers) tab, which decides who is an active contract, and
-- downloads one 顧客リスト出力 (customer list export) with 申込 ticked, which fills the other data. Each run is
-- kept in parkdirect_runs. Missing or wrong Park Direct data is kept in parkdirect_faults and asked from
-- Park Direct in one email per run (parkdirect_fault_mails): approved by the admin first, automatic once the
-- admin switches it on. The first runs only show what would change (pd_dry_run) until the admin turns it off.

create table if not exists public.parkdirect_runs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('daily', 'notice', 'request')),
  ok boolean not null,
  dry_run boolean not null default false,
  stage text,          -- where a failed run stopped: login, list, export, site
  error text,
  shown_total int,     -- number of contracts Park Direct's tab says it has
  read_total int,      -- rows the PC read from it
  detail jsonb         -- what changed (or would change) and the faults found
);
create index if not exists parkdirect_runs_created on public.parkdirect_runs (created_at desc);
alter table public.parkdirect_runs enable row level security;
drop policy if exists parkdirect_runs_admin on public.parkdirect_runs;
create policy parkdirect_runs_admin on public.parkdirect_runs for select to authenticated using ((select private.is_admin()));
revoke all on public.parkdirect_runs from anon;
revoke insert, update, delete on public.parkdirect_runs from authenticated;

create table if not exists public.parkdirect_fault_mails (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  run_id bigint references public.parkdirect_runs (id) on delete set null,
  state text not null default 'draft' check (state in ('draft', 'sent', 'discarded', 'superseded', 'failed')),
  to_address text not null,
  cc_address text,
  subject text not null,
  body text not null,
  fault_ids bigint[] not null default '{}',     -- first request for these faults
  reminder_ids bigint[] not null default '{}',  -- faults asked 7 days ago or more, still open
  decided_by uuid,     -- admin who sent or discarded it; null = sent automatically
  decided_at timestamptz,
  sent_at timestamptz,
  error text
);
alter table public.parkdirect_fault_mails enable row level security;
drop policy if exists parkdirect_fault_mails_admin on public.parkdirect_fault_mails;
create policy parkdirect_fault_mails_admin on public.parkdirect_fault_mails for select to authenticated using ((select private.is_admin()));
revoke all on public.parkdirect_fault_mails from anon;
revoke insert, update, delete on public.parkdirect_fault_mails from authenticated;

create table if not exists public.parkdirect_faults (
  id bigint generated always as identity primary key,
  external_ref text not null,          -- 'PD <申込番号>'
  space_no text,
  field text not null,                 -- name, kana, contractCode, plate, space, start, end
  problem text not null check (problem in ('missing', 'partial', 'wrong', 'duplicate', 'dates')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  resolved_at timestamptz,
  asked_at timestamptz,                -- first email to Park Direct sent
  asked_mail_id bigint references public.parkdirect_fault_mails (id) on delete set null,
  reminded_at timestamptz,
  reminder_mail_id bigint references public.parkdirect_fault_mails (id) on delete set null
);
create unique index if not exists parkdirect_faults_open on public.parkdirect_faults (external_ref, field, problem) where resolved_at is null;
alter table public.parkdirect_faults enable row level security;
drop policy if exists parkdirect_faults_admin on public.parkdirect_faults;
create policy parkdirect_faults_admin on public.parkdirect_faults for select to authenticated using ((select private.is_admin()));
revoke all on public.parkdirect_faults from anon;
revoke insert, update, delete on public.parkdirect_faults from authenticated;

alter table public.monthly_settings
  add column if not exists pd_mail_mode text not null default 'manual' check (pd_mail_mode in ('manual', 'auto')),
  add column if not exists pd_mail_mode_changed_at timestamptz,
  add column if not exists pd_mail_mode_changed_by uuid,
  add column if not exists pd_dry_run boolean not null default true,
  add column if not exists pd_dry_run_changed_at timestamptz,
  add column if not exists pd_dry_run_changed_by uuid,
  add column if not exists pd_run_requested_at timestamptz;
