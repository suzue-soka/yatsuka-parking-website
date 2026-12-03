-- Owner, 2026-12-03 (after PR 78):
--   * 様 or 御中 after the addressee's name, chosen on each DR / GN invoice (御中 for companies and insurers);
--   * an issued invoice without an AMS case (GN…) can be marked paid (入金済み) from the Other invoices page.
-- Needs 20261203000100_invoice_bank_general. Safe to run twice.

alter table public.driver_invoices add column if not exists honorific text not null default '様';
alter table public.driver_invoices drop constraint if exists driver_invoices_honorific_check;
alter table public.driver_invoices add constraint driver_invoices_honorific_check check (honorific in ('様', '御中'));

drop function if exists public.issue_driver_invoice(bigint, text, text, text, date, date, text, jsonb, text, text);
create or replace function public.issue_driver_invoice(
  p_case bigint, p_name text, p_postal text, p_address text, p_issued date, p_due date, p_tax_mode text, p_lines jsonb,
  p_bank text default null, p_code text default 'DR', p_honorific text default '様'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_lines jsonb := '[]'::jsonb;
  l jsonb;
  v_qty int; v_unit int; v_sum int := 0;
  v_sub int; v_tax int; v_total int;
  v_id uuid;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_code not in ('DR', 'GN') then raise exception 'unknown document code %', p_code; end if;
  if p_code = 'GN' and p_case is not null then raise exception 'a general invoice has no AMS case'; end if;
  if p_honorific not in ('様', '御中') then raise exception 'unknown honorific %', p_honorific; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  if p_issued is null or p_due is null then raise exception 'dates required'; end if;
  if p_due < p_issued then raise exception 'due date before issue date'; end if;
  if p_tax_mode not in ('exclusive', 'inclusive') then raise exception 'unknown tax mode'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'no lines'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    v_qty := (l->>'quantity')::int;
    v_unit := (l->>'unit_yen')::int;
    if coalesce(trim(l->>'description'), '') = '' or v_qty is null or v_qty <= 0 or v_unit is null or v_unit < 0 then
      raise exception 'bad line %', l;
    end if;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'description', trim(l->>'description'), 'quantity', v_qty, 'unit_yen', v_unit, 'amount_yen', v_qty * v_unit,
      'sub', coalesce(l->'sub', '[]'::jsonb)));
    v_sum := v_sum + v_qty * v_unit;
  end loop;
  if p_tax_mode = 'exclusive' then
    v_sub := v_sum; v_tax := floor(v_sum * 0.1); v_total := v_sum + v_tax;
  else
    v_total := v_sum; v_tax := floor(v_sum * 10 / 110.0); v_sub := v_sum - v_tax;
  end if;
  insert into public.driver_invoices (invoice_no, case_id, recipient_name, recipient_postal, recipient_address,
    issued_on, due_on, tax_mode, lines, subtotal_yen, tax_yen, total_yen, bank, honorific, created_by)
  values (public.next_doc_no(p_code, p_issued), p_case, trim(p_name), nullif(trim(p_postal), ''), nullif(trim(p_address), ''),
    p_issued, p_due, p_tax_mode, v_lines, v_sub, v_tax, v_total, nullif(trim(p_bank), ''), p_honorific, auth.uid())
  returning id into v_id;
  if p_case is not null then
    update public.ams_cases set status = 'invoiced', status_changed_at = now(), updated_at = now() where id = p_case;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'issue_driver_invoice', 'driver_invoice', v_id::text,
    jsonb_build_object('case', p_case, 'code', p_code, 'total', v_total));
  return v_id;
end;
$$;


-- Admin: mark an issued invoice that has no AMS case (GN…) as paid. DR invoices follow their case status.
create or replace function public.mark_driver_invoice_paid(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.driver_invoices set status = 'paid' where id = p_id and status = 'issued' and case_id is null;
  if not found then raise exception 'invoice not found, not issued, or linked to an AMS case'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'mark_driver_invoice_paid', 'driver_invoice', p_id::text, '{}'::jsonb);
end;
$$;

revoke all on function public.issue_driver_invoice(bigint, text, text, text, date, date, text, jsonb, text, text, text) from public, anon;
revoke all on function public.mark_driver_invoice_paid(uuid) from public, anon;
grant execute on function public.issue_driver_invoice(bigint, text, text, text, date, date, text, jsonb, text, text, text) to authenticated;
grant execute on function public.mark_driver_invoice_paid(uuid) to authenticated;
