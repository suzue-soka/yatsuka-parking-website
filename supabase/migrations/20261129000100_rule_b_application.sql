-- Rule B application form (owner, 2026-11-29): the shop gives its opening hours and chooses each
-- button's validation value in yen. Additive only: nothing is dropped or rewritten.
--  * partners.open_time / close_time: "HH:MM" as entered on the application.
--  * machine_requests.items takes a second shape, [{"values": [400, 1200]}, …] (yen), next to the
--    older [{"discounts": ["1h"]}, …]. No constraint checks the column on insert; the purchase
--    function order_machine_request still accepts only the older shape, so a request made with
--    values cannot be ordered through the portal (鈴江 sends the order form to Amano instead).
alter table public.partners
  add column if not exists open_time text,
  add column if not exists close_time text;
alter table public.partners drop constraint if exists partners_open_time_fmt;
alter table public.partners add constraint partners_open_time_fmt
  check (open_time is null or open_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
alter table public.partners drop constraint if exists partners_close_time_fmt;
alter table public.partners add constraint partners_close_time_fmt
  check (close_time is null or close_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$');
comment on column public.partners.open_time is 'Opening time given on the application (HH:MM), rule B form of 2026-11-29';
comment on column public.partners.close_time is 'Closing time given on the application (HH:MM); at or before open_time means the next day';
