-- Postcode on its own field for partner stores (owner, 2026-12-22): asked on the application form and in
-- the shop's change request, saved as 340-0022. Functions and policy written from the live definitions
-- (pg_get_functiondef / pg_policy, 2026-12-22).

alter table public.partners add column if not exists postal_code text;

-- The shop may read it (column grant of 20261222000600_partner_internal_columns.sql)
grant select (postal_code) on public.partners to authenticated;

-- A change request may carry the postcode
drop policy change_requests_insert on public.change_requests;
create policy change_requests_insert on public.change_requests for insert to authenticated
  with check (partner_id = (select private.my_partner_id()) and created_by = (select auth.uid()) and status = 'pending'
              and changes ?| array['name', 'name_kana', 'representative', 'postal_code', 'address', 'billing_name', 'billing_address', 'permission_b']
              and not (changes - array['name', 'name_kana', 'representative', 'postal_code', 'address', 'billing_name', 'billing_address', 'permission_b'] <> '{}'::jsonb)
              and (not changes ? 'permission_b' or jsonb_typeof(changes->'permission_b') = 'boolean'));

-- Approving the request applies the postcode
create or replace function public.review_change_request(p_id bigint, p_approve boolean, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r public.change_requests;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select * into r from public.change_requests where id = p_id and status = 'pending' for update;
  if r.id is null then raise exception 'request not found or already reviewed'; end if;
  if p_approve then
    update public.partners set
      name            = coalesce(nullif(trim(r.changes->>'name'), ''), name),
      name_kana       = coalesce(nullif(trim(r.changes->>'name_kana'), ''), name_kana),
      representative  = coalesce(nullif(trim(r.changes->>'representative'), ''), representative),
      postal_code     = coalesce(nullif(trim(r.changes->>'postal_code'), ''), postal_code),
      address         = coalesce(nullif(trim(r.changes->>'address'), ''), address),
      billing_name    = coalesce(nullif(trim(r.changes->>'billing_name'), ''), billing_name),
      billing_address = coalesce(nullif(trim(r.changes->>'billing_address'), ''), billing_address),
      permission_b    = coalesce((r.changes->>'permission_b')::boolean, permission_b)
    where id = r.partner_id;
  end if;
  update public.change_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
   where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when p_approve then 'approve_change' else 'reject_change' end, 'change_request', p_id::text, r.changes);
end;
$function$;

-- Three months after a rejection the postcode is erased with the address (20261222000500_rejected_applicants.sql)
create or replace function public.erase_rejected_applicant(p_partner uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  update public.partners set
    representative = null, contact_name = null, email = null, invoice_email = null, phone = null, public_phone = null,
    postal_code = null, address = null, billing_name = null, billing_address = null, name_kana = null, website = null, hours = null,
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
