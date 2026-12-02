-- Park Direct notification emails that change the monthly contracts (owner, 2026-12-02).
-- A Google Apps Script in suzue.soka@gmail.com sends each Park Direct email to /api/parkdirect/notify;
-- the ones about a new contract or a cancellation are stored here as pending. The office PC asks
-- /api/parkdirect/pending, and only when something is pending it downloads Park Direct's customer
-- list and sends it to /api/parkdirect/ingest, which updates monthly_cars and marks them synced.
-- Safe to run twice.

create table if not exists public.parkdirect_notices (
  id bigint generated always as identity primary key,
  gmail_id text not null unique,     -- Gmail message id, so the same email is stored once
  kind text not null check (kind in ('contract', 'cancel_request', 'cancelled', 'contract_cancelled')),
  subject text not null,
  space_no text,                     -- 自社区画管理番号 in the email
  detail_url text,                   -- link to the Park Direct management site
  date_text text,                    -- 解約予定日 / 解約完了日 as written in the email
  received_at timestamptz not null,
  created_at timestamptz not null default now(),
  synced_at timestamptz,             -- when a customer list downloaded after this email was applied
  sync_detail jsonb
);
create index if not exists parkdirect_notices_pending_idx on public.parkdirect_notices (received_at) where synced_at is null;

alter table public.parkdirect_notices enable row level security;
drop policy if exists parkdirect_notices_admin on public.parkdirect_notices;
create policy parkdirect_notices_admin on public.parkdirect_notices for select to authenticated using ((select private.is_admin()));
revoke all on public.parkdirect_notices from anon;
revoke insert, update, delete on public.parkdirect_notices from authenticated;
