-- Company name apart from the store name on the application form (owner, 2026-12-24 "+++"): partners.name is the
-- store name, company_name the company (法人名), optional for sole proprietors. Invoices are addressed to the company:
-- approval copies it into billing_name, the store name when there is none.

alter table public.partners add column if not exists company_name text;

-- The shop may read it (column grant of 20261222000600_partner_internal_columns.sql)
grant select (company_name) on public.partners to authenticated;

-- Written from the live definition (pg_get_functiondef, 2026-12-24); only the billing_name line changes.
create or replace function public.approve_application(p_partner uuid)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_code text;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  perform pg_advisory_xact_lock(hashtext('partner_code'));
  if not exists (select 1 from public.partners where id = p_partner and status = 'applied') then
    raise exception 'application not found or already reviewed';
  end if;
  select 'P' || lpad((coalesce(max(substring(partner_code from 2)::int), 0) + 1)::text, 3, '0')
    into v_code from public.partners where partner_code is not null;
  update public.partners
     set partner_code = v_code, status = 'approved', approved_at = now(), reviewed_by = auth.uid(),
         billing_name = coalesce(billing_name, nullif(trim(company_name), ''), name), billing_address = coalesce(billing_address, address)
   where id = p_partner;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'approve_application', 'partner', p_partner::text, jsonb_build_object('partner_code', v_code));
  return v_code;
end;
$function$;
