-- Partner application (owner, 2026-12-07): the paper roll set the shop chose for its first order
-- (SP-7, 10巻セット or 60巻セット). Sent to Amano with the machine settings when the shop is approved.
alter table public.machine_requests
  add column if not exists paper_roll text;
