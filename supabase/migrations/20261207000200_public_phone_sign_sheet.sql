-- Partner application (owner, 2026-12-07): the phone number for the public (shown on the information
-- sheet posted in the car park) besides the business number in `phone`, and the text of that sheet as
-- the shop left it next to its consent: { name, line, phone, hours, closed, benefit }.
alter table public.partners
  add column if not exists public_phone text,
  add column if not exists sign_sheet jsonb;
