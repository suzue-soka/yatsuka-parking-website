-- Daily Park Direct check, owner's list of 2026-12-23 18:17 JST.
-- No trial mode and no "Run now": their settings go. Each fault records when it was put into the email that
-- waits for the admin's button (shown in red in the Control Monitor list until the email is sent).

alter table public.parkdirect_faults
  add column if not exists drafted_at timestamptz,
  add column if not exists draft_mail_id bigint references public.parkdirect_fault_mails (id) on delete set null;

alter table public.monthly_settings
  drop column if exists pd_dry_run,
  drop column if exists pd_dry_run_changed_at,
  drop column if exists pd_dry_run_changed_by,
  drop column if exists pd_run_requested_at;

-- The trial run of 2026-12-23 11:00 JST changed nothing; without its column it would read as a real run.
delete from public.parkdirect_runs where dry_run;
alter table public.parkdirect_runs drop column dry_run;
