-- Loaner handover/return receipt 代替機 貸出・返却確認書 (owner, 2026-12-22).
-- 1. Only loaners registered with a serial number can be lent (the receipt prints it); a serial number
--    belongs to one machine only.
-- 2. Each loan gets its document number PKY-KS-YYYYMM-NNNNNN (KS = 貸出, owner's code), taken when the loan is
--    recorded, dated on the lending day. The number never changes, also when the loan is edited.
-- Functions below are the production definitions of 2026-12-22 (pg_get_functiondef) with only these additions.

create unique index if not exists loaner_machines_serial_no_unique
  on public.loaner_machines (serial_no) where serial_no is not null;

alter table public.machine_loans add column if not exists doc_no text unique;

create or replace function public.doc_branch_code(p_code text)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  select case p_code
    when 'NK' then 'PKY-PS' when 'PS' then 'PKY-PS'
    when 'AC' then 'PKY-AC' when 'DR' then 'PKY-DR'
    when 'KS' then 'PKY-KS'
    when 'GN' then 'SZE-GN' when 'CN' then 'SZE-CN'
    when 'EN' then 'SZE-NH' when 'NH' then 'SZE-NH'
    when 'EQ' then 'PKY-EQ'
  end
$function$;

create or replace function public.save_machine_loan(p_id bigint, p_store_no integer, p_partner uuid, p_lent_on date, p_returned_on date, p_note text)
 returns bigint
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_id bigint; v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if exists (select 1 from public.loaner_machines where store_no = p_store_no and ordered_on is not null and received_on is null) then
    raise exception 'loaner not received yet';
  end if;
  if exists (select 1 from public.loaner_machines where store_no = p_store_no and serial_no is null) then
    raise exception 'loaner has no serial number';
  end if;
  if p_id is null then
    insert into public.machine_loans (store_no, partner_id, lent_on, returned_on, note, updated_by, doc_no)
    values (p_store_no, p_partner, p_lent_on, p_returned_on, nullif(trim(p_note), ''), auth.uid(), public.next_doc_no('KS', p_lent_on))
    returning id into v_id;
  else
    select to_jsonb(l) into v_before from public.machine_loans l where id = p_id for update;
    if v_before is null then raise exception 'loan not found'; end if;
    update public.machine_loans
       set store_no = p_store_no, partner_id = p_partner, lent_on = p_lent_on, returned_on = p_returned_on,
           note = nullif(trim(p_note), ''), updated_at = now(), updated_by = auth.uid()
     where id = p_id;
    v_id := p_id;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when p_id is null then 'add_machine_loan' else 'update_machine_loan' end, 'machine_loan',
          v_id::text, jsonb_build_object('before', v_before, 'store_no', p_store_no, 'partner_id', p_partner,
          'lent_on', p_lent_on, 'returned_on', p_returned_on, 'note', p_note));
  return v_id;
end;
$function$;
