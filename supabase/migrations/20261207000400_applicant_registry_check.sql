-- Partner applicants checked on the National Tax Agency's public data (owner, 2026-12-07).
-- reg_number: the 13-digit 法人番号 (corporations) or the invoice registration number T + 13 digits (sole proprietors).
-- registry_check: what the NTA Web-API answered (lib/nta.js), shown in admin beside 承認.
-- Sole proprietors may also send the first page of the tax return or a business permit.
begin;

alter table public.partners
  add column if not exists reg_number text check (reg_number is null or reg_number ~ '^T?[0-9]{13}$'),
  add column if not exists registry_check jsonb;

alter table public.partners drop constraint if exists partners_doc_kind_check;
alter table public.partners
  add constraint partners_doc_kind_check check (doc_kind in ('registry', 'kaigyo', 'tax_return', 'permit'));

commit;
