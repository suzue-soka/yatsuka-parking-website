-- Rejected applications (Jose 2026-12-22). Run after 20261222000400_invoice_email.sql.
--
-- 1. The National Tax Agency check result is for admin only (Jose: the registered address is not shown to the
--    shop). partners is readable by the shop for its own row, every column, so partners.registry_check moves to
--    the admin-only table of the registered address, renamed partner_registry. The data is copied first.
alter table public.partner_registered_address rename to partner_registry;
alter table public.partner_registry alter column address drop not null;
alter table public.partner_registry alter column checked_at drop not null;
alter table public.partner_registry add column if not exists registry_check jsonb;
insert into public.partner_registry (partner_id, registry_check)
select id, registry_check from public.partners where registry_check is not null
on conflict (partner_id) do update set registry_check = excluded.registry_check;
alter table public.partners drop column if exists registry_check;

-- 2. Three months after a rejection, the applicant's personal data is erased (Jose 2026-12-22). Kept as the record:
--    name, corporate / invoice number, status, rejection date and reason, category, opening times, consent dates
--    and terms version. Erased:
--    - partners: representative, contact name, email, invoice email, phones, address, billing name and address,
--      furigana, website, opening hours text, closing days, information sheet text, ticket name, Suzue's correction
--      (revision) and its note (changes_note)
--    - partner_registry: the row (registered address and the NTA check)
--    - application_calls: the rows (person and notes of Suzue's phone calls)
--    - audit_log: the person and note of logged calls, the note and changed values of correction requests
--    The proof document is deleted by the same daily job (lib/document-retention.js). Cannot be undone.
alter table public.partners add column if not exists personal_data_erased_at timestamptz;

create or replace function public.erase_rejected_applicant(p_partner uuid)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.partners set
    representative = null, contact_name = null, email = null, invoice_email = null, phone = null, public_phone = null,
    address = null, billing_name = null, billing_address = null, name_kana = null, website = null, hours = null,
    holidays = null, sign_sheet = null, ticket_name = null, revision = null, changes_note = null,
    personal_data_erased_at = now()
  where id = p_partner and status = 'rejected' and personal_data_erased_at is null;
  if not found then return false; end if;
  delete from public.partner_registry where partner_id = p_partner;
  delete from public.application_calls where partner_id = p_partner;
  update public.audit_log set detail = detail - 'person' - 'note' - 'changed'
   where entity = 'partner' and entity_id = p_partner::text
     and action in ('add_application_call', 'request_application_changes', 'request_application_resubmission');
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (null, 'erase_rejected_applicant', 'partner', p_partner::text, '{}'::jsonb);
  return true;
end;
$$;
revoke all on function public.erase_rejected_applicant(uuid) from public, anon, authenticated;
grant execute on function public.erase_rejected_applicant(uuid) to service_role;
