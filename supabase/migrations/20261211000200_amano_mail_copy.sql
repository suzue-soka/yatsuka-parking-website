-- A copy of every email sent to Amano (owner, 2026-12-11), resends included: recipients, subject and the
-- full text as sent, shown on the admin partner page. Rows from before this change have no copy.
begin;

alter table public.amano_mails add column if not exists to_addr text;
alter table public.amano_mails add column if not exists cc_addr text;
alter table public.amano_mails add column if not exists subject text;
alter table public.amano_mails add column if not exists body text;

commit;
