-- Suzue orders its own QR割引発券機 (loaners) from Amano from the admin (owner, 2026-12-22): the order
-- creates the machines in the loaner register as ordered (発注済み), with their Btn. IDs and values; when a
-- machine arrives admin enters its serial number and marks it received (受取済み). An ordered machine
-- cannot be lent. The email to Amano is the shops' order email; each send is kept in loaner_orders.

begin;

create table if not exists public.loaner_orders (
  id bigserial primary key,
  at timestamptz not null default now(),
  machines int not null check (machines between 1 and 4),
  result text check (result in ('sent', 'unset', 'failed')),
  error text,
  to_addr text,
  cc_addr text,
  subject text,
  body text,
  sent_by uuid
);
alter table public.loaner_orders enable row level security;
drop policy if exists loaner_orders_admin on public.loaner_orders;
create policy loaner_orders_admin on public.loaner_orders for select to authenticated using (private.is_admin());

-- Machines already in the register have no order: they count as received.
alter table public.loaner_machines add column if not exists order_id bigint references public.loaner_orders (id);
alter table public.loaner_machines add column if not exists ordered_on date;
alter table public.loaner_machines add column if not exists received_on date;

-- p_machines: [{ "b1": 800 | "full" | null, "b2": ... }, ...], one element per machine (null = 未使用).
-- Btn. IDs from the top, two per machine: 98・99, then 96・97, 94・95, 92・93 (owner, 2026-12-06: loaners at
-- the top). Returns the order id and, per machine, its two Btn. IDs.
create or replace function public.order_loaner_machines(p_machines jsonb)
 returns table(order_id bigint, machine int, store_no int, store_no2 int)
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_order bigint; v_n int; v_i int := 0; v_k int; it jsonb; b1 jsonb; b2 jsonb;
        v_today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  v_n := jsonb_array_length(coalesce(p_machines, '[]'::jsonb));
  if v_n < 1 or v_n > 4 then raise exception 'order 1 to 4 machines'; end if;
  perform pg_advisory_xact_lock(hashtext('button_ids'));
  insert into public.loaner_orders (machines, sent_by) values (v_n, auth.uid()) returning id into v_order;
  for it in select * from jsonb_array_elements(p_machines) loop
    v_i := v_i + 1;
    select k into v_k from generate_series(49, 46, -1) k
     where not exists (select 1 from public.store_numbers s where s.store_no in (2 * k, 2 * k + 1)
                        and (s.valid_to is null or s.valid_to > v_today))
       and not exists (select 1 from public.loaner_machines m
                        where m.store_no in (2 * k, 2 * k + 1) or m.store_no2 in (2 * k, 2 * k + 1))
     order by k desc limit 1;
    if v_k is null then raise exception 'no free loaner Btn. ID pair left (92 to 99)'; end if;
    b1 := it -> 'b1';
    b2 := it -> 'b2';
    insert into public.loaner_machines (store_no, store_no2, button1_yen, button2_yen, button1_full, button2_full,
                                        order_id, ordered_on, updated_by)
    values (2 * v_k, 2 * v_k + 1,
            case when jsonb_typeof(b1) = 'number' then (b1 #>> '{}')::int end,
            case when jsonb_typeof(b2) = 'number' then (b2 #>> '{}')::int end,
            coalesce(b1 #>> '{}', '') = 'full', coalesce(b2 #>> '{}', '') = 'full',
            v_order, v_today, auth.uid());
    order_id := v_order; machine := v_i; store_no := 2 * v_k; store_no2 := 2 * v_k + 1;
    return next;
  end loop;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'order_loaner_machines', 'loaner_order', v_order::text, jsonb_build_object('machines', p_machines));
end;
$function$;
revoke all on function public.order_loaner_machines(jsonb) from public, anon;
grant execute on function public.order_loaner_machines(jsonb) to authenticated, service_role;

-- A machine has arrived: its serial number and the day it was received.
create or replace function public.receive_loaner_machine(p_store_no int, p_serial_no text, p_received_on date)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if nullif(trim(p_serial_no), '') is null or p_received_on is null then raise exception 'serial number and day required'; end if;
  update public.loaner_machines
     set serial_no = trim(p_serial_no), received_on = p_received_on, updated_at = now(), updated_by = auth.uid()
   where store_no = p_store_no;
  if not found then raise exception 'loaner not found'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'receive_loaner_machine', 'loaner_machine', p_store_no::text,
          jsonb_build_object('serial_no', p_serial_no, 'received_on', p_received_on));
end;
$function$;
revoke all on function public.receive_loaner_machine(int, text, date) from public, anon;
grant execute on function public.receive_loaner_machine(int, text, date) to authenticated, service_role;

-- save_machine_loan as it is in the database (pg_get_functiondef, 2026-12-22), plus one check:
-- a machine that is ordered and not yet received cannot be lent.
CREATE OR REPLACE FUNCTION public.save_machine_loan(p_id bigint, p_store_no integer, p_partner uuid, p_lent_on date, p_returned_on date, p_note text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_id bigint; v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if exists (select 1 from public.loaner_machines where store_no = p_store_no and ordered_on is not null and received_on is null) then
    raise exception 'loaner not received yet';
  end if;
  if p_id is null then
    insert into public.machine_loans (store_no, partner_id, lent_on, returned_on, note, updated_by)
    values (p_store_no, p_partner, p_lent_on, p_returned_on, nullif(trim(p_note), ''), auth.uid())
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

commit;
