-- Postcode of the billing address (owner, 2026-12-24 JST): asked in the application form when the box
-- 「請求書の宛先住所が店舗と異なる」 is ticked, with address autofill, saved as 340-0022.
alter table public.partners add column if not exists billing_postal_code text;

-- The shop may read it (column grant of 20261222000600_partner_internal_columns.sql)
grant select (billing_postal_code) on public.partners to authenticated;

-- Three months after a rejection it is erased with the address. Copied from the database
-- (pg_get_functiondef, 2026-12-24); only billing_postal_code is new.
create or replace function public.erase_rejected_applicant(p_partner uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  update public.partners set
    representative = null, contact_name = null, email = null, invoice_email = null, phone = null, public_phone = null,
    postal_code = null, address = null, billing_name = null, billing_postal_code = null, billing_address = null, name_kana = null, website = null, hours = null,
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
$function$;
