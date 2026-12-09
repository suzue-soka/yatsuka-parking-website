-- Remove the old machine-sale procedure (owner, 2026-12-09): Suzue does not order, sell or deliver
-- QR割引発券機. The shop applies, Suzue approves and emails Amano, Amano sends the order form to the shop,
-- the shop stamps and returns it to Amano, Amano programs the machine and sends it to the shop.
-- No screen calls the functions below any more (website PR of 2026-12-09).
-- Kept: the machines, machine_reports and invoices tables and their rows (test data is deleted in launch step 6),
-- and invoice kind 'equipment' until the test invoice EQ-2026-000001 is deleted.

begin;

-- 1. Machine orders, payment, shipment and the old start of service
drop function if exists public.order_machine_request(bigint, boolean);
drop function if exists public.order_validation_machine();
drop function if exists public.order_validation_machines(jsonb);
drop function if exists public.request_more_machines(jsonb);
drop function if exists public.cancel_machine_order(uuid, date, integer, text);
drop function if exists public.cancel_my_machine_order(uuid);
drop function if exists public.cancel_unpaid_machine_order(uuid);
drop function if exists private.cancel_unpaid_order(uuid, text);
drop function if exists public.record_shipment(uuid, jsonb, text, text, date, date);
drop function if exists public.mark_amano_ordered(uuid, date);
drop function if exists public.mark_machines_amano_ordered(bigint[], date);
drop function if exists public.set_planned_stores(uuid, jsonb);
drop function if exists public.start_service(uuid, date, jsonb);
drop function if exists public.machine_first_use(uuid);

-- 2. Bank payment: same as before, without the machine-invoice step (machine IDs, status 準備中)
create or replace function public.confirm_bank_payment(p_invoice uuid, p_paid_on date, p_amount integer, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_inv public.invoices; v_paid int;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_paid_on is null or p_paid_on > (now() at time zone 'Asia/Tokyo')::date then
    raise exception 'the payment date cannot be in the future';
  end if;
  if p_amount is null or p_amount <= 0 then raise exception 'the amount must be positive'; end if;
  select * into v_inv from public.invoices where id = p_invoice for update;
  if v_inv.id is null or v_inv.status not in ('published', 'paid') then raise exception 'invoice not payable'; end if;
  insert into public.payments (invoice_id, method, amount_yen, paid_on, confirmed_by, note)
  values (p_invoice, 'bank', p_amount, p_paid_on, auth.uid(), p_note);
  select coalesce(sum(amount_yen), 0) into v_paid from public.payments where invoice_id = p_invoice;
  if v_paid >= v_inv.total_yen and v_inv.status = 'published' then
    update public.invoices set status = 'paid' where id = p_invoice;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'confirm_bank_payment', 'invoice', p_invoice::text, jsonb_build_object('amount', p_amount, 'paid_on', p_paid_on));
end;
$function$;

drop function if exists private.assign_machine_ids(uuid);
drop function if exists private.settle_partner_status(uuid);

-- 3. No EQ document code (owner, 2026-12-08: Suzue sells no equipment)
create or replace function public.doc_branch_code(p_code text)
 returns text
 language sql
 immutable
 set search_path to ''
as $function$
  select case p_code
    when 'NK' then 'PKY-PS' when 'PS' then 'PKY-PS'
    when 'AC' then 'PKY-AC' when 'DR' then 'PKY-DR'
    when 'GN' then 'SZE-GN' when 'CN' then 'SZE-CN'
    when 'EN' then 'SZE-NH' when 'NH' then 'SZE-NH' -- EN here is the old 納品書 code; energy has its own function
  end
$function$;

-- 4. Statuses of the old procedure: 入金待ち, 準備中, 発送済み (partners) and 注文済み (requests)
alter table public.partners drop constraint partners_status_check;
alter table public.partners add constraint partners_status_check
  check (status in ('applied', 'approved', 'active', 'suspended', 'terminated', 'rejected'));
alter table public.machine_requests drop constraint machine_requests_status_check;
alter table public.machine_requests add constraint machine_requests_status_check
  check (status in ('pending', 'approved', 'rejected', 'withdrawn', 'cancelled'));

commit;
