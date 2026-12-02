-- Office PC fetches the personal data behind the HENNGE link of each AMS report — owner, 2026-12-02.
-- The Gmail script sends the AMS emails and the HENNGE verification-code emails to the site; the office PC
-- asks for pending links and for the code. Needs migration 20261202000500_ams_cases. Safe to run twice.

alter table public.ams_cases add column if not exists hennge_url text;
alter table public.ams_cases add column if not exists hennge_status text
  check (hennge_status in ('pending', 'done', 'failed'));
alter table public.ams_cases add column if not exists hennge_attempts int not null default 0;
alter table public.ams_cases add column if not exists hennge_error text;
alter table public.ams_cases add column if not exists hennge_tried_at timestamptz;

-- HENNGE verification codes (6 digits, valid 10 minutes, single use). Service role only; rows older than a
-- day are deleted by the site when a new code arrives.
create table if not exists public.ams_hennge_codes (
  id bigint generated always as identity primary key,
  gmail_id text unique,
  code text not null,
  requested_at timestamptz,
  received_at timestamptz not null default now(),
  used_at timestamptz
);
alter table public.ams_hennge_codes enable row level security;
revoke all on public.ams_hennge_codes from anon, authenticated;
