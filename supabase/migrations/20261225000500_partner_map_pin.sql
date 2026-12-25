-- A shop's pin moved by hand on its admin page (owner, 2026-12-25): shops in one building (Docomo 1F and ZELE 2F,
-- コリーナ谷塚, 瀬崎1-9-1) get the same point from the address search. null = the pin comes from the address, as before.
-- Value: { "lat": .., "lng": .., "address": the shop's address when the pin was moved, "at": time }. Used on the admin
-- partner page and page 2 of the sticker PDF. Internal column: not granted to signed-in users (shops and admin alike,
-- 20261222000600_partner_internal_columns.sql); admin pages read and write it with the service role.

alter table public.partners add column if not exists map_pin jsonb;

comment on column public.partners.map_pin is 'Pin moved by hand on the admin page: {lat, lng, address, at}; null = from the address';
