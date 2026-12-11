-- Partner application (owner, 2026-12-11): the store name printed on the QR discount ticket, Amano's
-- ②店舗名 (at most 10 characters), as the shop left it on the ticket sample in step 6.
alter table public.partners
  add column if not exists ticket_name text;

alter table public.partners
  drop constraint if exists partners_ticket_name_len;
alter table public.partners
  add constraint partners_ticket_name_len check (ticket_name is null or char_length(ticket_name) <= 10);
