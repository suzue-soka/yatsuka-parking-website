-- Btn. IDs (owner, 2026-12-06). Amano's 店No. is the ID of one button of a QR discount ticket machine
-- ("Btn. ID" on the admin pages); the Partner ID (P001…) is Suzue's own number and is unknown to Amano.
-- Every machine gets two Btn. IDs (01 to 90, a pair: odd, even) when its order is approved, also when
-- button 2 is not used, and keeps them; a settings change only changes the value of a button.
-- Loaner machines hold one Btn. ID per button as well.

-- 1. A button's own row: machine, button, value. A value is yen or 'full' (全額無料); empty = not used.
alter table public.store_numbers alter column discount_code drop not null;
alter table public.store_numbers add column if not exists machine_no integer;
alter table public.store_numbers add column if not exists button integer;
alter table public.store_numbers add column if not exists value text;
alter table public.store_numbers add column if not exists request_id bigint references public.machine_requests(id);
alter table public.store_numbers drop constraint if exists store_numbers_button_check;
alter table public.store_numbers add constraint store_numbers_button_check check (button is null or button in (1, 2));
alter table public.store_numbers drop constraint if exists store_numbers_value_check;
alter table public.store_numbers add constraint store_numbers_value_check check (value is null or value = 'full' or value ~ '^[1-9][0-9]*$');

-- 2. 全額無料 as a discount type, so invoices and the portal can name it (no fixed amount: 0).
alter table public.discount_types drop constraint if exists discount_types_unit_yen_check;
alter table public.discount_types add constraint discount_types_unit_yen_check check (unit_yen >= 0);
insert into public.discount_types (code, label, hours, unit_yen, sort, listed)
values ('full', '全額無料', null, 0, 900, false)
on conflict (code) do nothing;

-- 3. Loaner machines: the Btn. ID of button 2, and 全額無料 on a button.
alter table public.loaner_machines add column if not exists store_no2 integer;
alter table public.loaner_machines add column if not exists button1_full boolean not null default false;
alter table public.loaner_machines add column if not exists button2_full boolean not null default false;
alter table public.loaner_machines drop constraint if exists loaner_machines_store_no2_check;
alter table public.loaner_machines add constraint loaner_machines_store_no2_check check (store_no2 is null or (store_no2 > 0 and store_no2 <> store_no));
alter table public.loaner_machines drop constraint if exists loaner_machines_store_no2_key;
alter table public.loaner_machines add constraint loaner_machines_store_no2_key unique (store_no2);

-- A number is either a store's own or a loaner's, never both (now also the loaner's second number).
create or replace function private.store_no_not_both()
 returns trigger
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if tg_table_name = 'loaner_machines' then
    if exists (select 1 from public.store_numbers where store_no in (new.store_no, new.store_no2)) then
      raise exception '店No.% is already a partner store''s own store ID', new.store_no;
    end if;
    if exists (select 1 from public.loaner_machines m where m.store_no <> new.store_no
                and (m.store_no = new.store_no2 or m.store_no2 in (new.store_no, new.store_no2))) then
      raise exception '店No.% is a loaner machine', coalesce(new.store_no2, new.store_no);
    end if;
  elsif exists (select 1 from public.loaner_machines where store_no = new.store_no or store_no2 = new.store_no) then
    raise exception '店No.% is a loaner machine', new.store_no;
  end if;
  return new;
end;
$function$;
drop trigger if exists loaner_store_no_free on public.loaner_machines;
create trigger loaner_store_no_free before insert or update of store_no, store_no2 on public.loaner_machines
  for each row execute function private.store_no_not_both();

-- Who a number belongs to on a day: the loaner's second number follows the same loans.
create or replace view private.store_owners as
 select sn.store_no,
    sn.partner_id,
    sn.discount_code,
    sn.valid_from as from_day,
    sn.valid_to as to_day,
    null::integer as loan_store_no
   from public.store_numbers sn
union all
 select l.store_no,
    l.partner_id,
    null::text as discount_code,
    l.lent_on as from_day,
    (l.returned_on + 1) as to_day,
    l.store_no as loan_store_no
   from public.machine_loans l
union all
 select m.store_no2,
    l.partner_id,
    null::text as discount_code,
    l.lent_on as from_day,
    (l.returned_on + 1) as to_day,
    l.store_no as loan_store_no
   from public.machine_loans l
   join public.loaner_machines m on m.store_no = l.store_no
  where m.store_no2 is not null;

drop function if exists public.save_loaner_machine(integer, text, text, integer, integer, text);
create or replace function public.save_loaner_machine(p_store_no integer, p_model text, p_serial_no text, p_button1_yen integer, p_button2_yen integer, p_note text,
                                                      p_store_no2 integer default null, p_button1_full boolean default false, p_button2_full boolean default false)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_new boolean;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  v_new := not exists (select 1 from public.loaner_machines where store_no = p_store_no);
  insert into public.loaner_machines (store_no, store_no2, model, serial_no, button1_yen, button2_yen, button1_full, button2_full, note, updated_by)
  values (p_store_no, p_store_no2, nullif(trim(p_model), ''), nullif(trim(p_serial_no), ''),
          case when coalesce(p_button1_full, false) then null else p_button1_yen end,
          case when coalesce(p_button2_full, false) then null else p_button2_yen end,
          coalesce(p_button1_full, false), coalesce(p_button2_full, false), nullif(trim(p_note), ''), auth.uid())
  on conflict (store_no) do update
    set store_no2 = excluded.store_no2, model = excluded.model, serial_no = excluded.serial_no, button1_yen = excluded.button1_yen,
        button2_yen = excluded.button2_yen, button1_full = excluded.button1_full, button2_full = excluded.button2_full,
        note = excluded.note, updated_at = now(), updated_by = auth.uid();
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when v_new then 'add_loaner_machine' else 'update_loaner_machine' end, 'loaner_machine',
          p_store_no::text, jsonb_build_object('store_no2', p_store_no2, 'model', p_model, 'serial_no', p_serial_no,
          'button1_yen', p_button1_yen, 'button2_yen', p_button2_yen, 'button1_full', p_button1_full, 'button2_full', p_button2_full, 'note', p_note));
end;
$function$;
revoke all on function public.save_loaner_machine(integer, text, text, integer, integer, text, integer, boolean, boolean) from public, anon;
grant execute on function public.save_loaner_machine(integer, text, text, integer, integer, text, integer, boolean, boolean) to authenticated, service_role;

-- 4. The discount type of a button value ('y400' for 400円), made on first use; 'full' exists; empty = none.
create or replace function private.value_code(p_value text)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_code text;
begin
  if p_value is null then return null; end if;
  if p_value = 'full' then return 'full'; end if;
  select code into v_code from public.discount_types where unit_yen = p_value::int and hours is null and code like 'y%' limit 1;
  if v_code is null then
    v_code := 'y' || p_value;
    insert into public.discount_types (code, label, hours, unit_yen, sort, listed)
    values (v_code, to_char(p_value::int, 'FM999,999,999') || '円', null, p_value::int, 100 + p_value::int / 100, false)
    on conflict (code) do nothing;
  end if;
  return v_code;
end;
$function$;

-- One value of a request item: {"values":[400,"full"]} or the old {"discounts":["1h"]}.
create or replace function private.item_value(p_item jsonb, p_i integer)
 returns text
 language sql
 stable
 set search_path to ''
as $function$
  select coalesce(p_item->'values'->>p_i,
                  (select d.unit_yen::text from public.discount_types d where d.code = p_item->'discounts'->>p_i));
$function$;

-- 5. Approved machine order (application or extra machines): two Btn. IDs per machine, the lowest free
--    pair from 01-02 to 89-90. Running it again for the same request changes nothing.
create or replace function public.assign_button_ids(p_request bigint)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r record; it jsonb; v_machine int; v_k int; v_n int := 0; v text;
        v_from date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select id, partner_id, kind, status, items into r from public.machine_requests where id = p_request;
  if r.id is null or r.status <> 'approved' or r.kind not in ('application', 'additional') then
    raise exception 'request not approved or not a machine order';
  end if;
  if exists (select 1 from public.store_numbers where request_id = p_request) then return 0; end if;
  perform pg_advisory_xact_lock(hashtext('button_ids'));
  select coalesce(max(machine_no), 0) into v_machine from public.store_numbers where partner_id = r.partner_id;
  for it in select * from jsonb_array_elements(r.items) loop
    select k into v_k from generate_series(1, 45) k
     where not exists (select 1 from public.store_numbers s where s.store_no in (2 * k - 1, 2 * k)
                        and (s.valid_to is null or s.valid_to > v_from))
       and not exists (select 1 from public.loaner_machines m where m.store_no in (2 * k - 1, 2 * k) or m.store_no2 in (2 * k - 1, 2 * k))
     order by k limit 1;
    if v_k is null then raise exception 'no free Btn. ID pair left (01 to 90)'; end if;
    v_machine := v_machine + 1;
    for b in 1..2 loop
      v := private.item_value(it, b - 1);
      insert into public.store_numbers (store_no, partner_id, discount_code, valid_from, machine_no, button, value, request_id)
      values (2 * v_k - 2 + b, r.partner_id, private.value_code(v), v_from, v_machine, b, v, p_request);
    end loop;
    v_n := v_n + 1;
  end loop;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'assign_button_ids', 'machine_request', p_request::text, jsonb_build_object('machines', v_n));
  return v_n;
end;
$function$;
revoke all on function public.assign_button_ids(bigint) from public, anon;
grant execute on function public.assign_button_ids(bigint) to authenticated, service_role;

-- 6. Approved settings change: the new values go onto the buttons; the Btn. IDs stay.
--    One machine (the request names a target): p_machine_no says which. All machines: in machine order.
create or replace function public.apply_button_values(p_request bigint, p_machine_no integer default null)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r record; it jsonb; i int := 0; v_machine int; v_n int := 0; v text;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select id, partner_id, kind, status, items, target into r from public.machine_requests where id = p_request;
  if r.id is null or r.status <> 'approved' or r.kind <> 'change' then
    raise exception 'request not approved or not a settings change';
  end if;
  if not exists (select 1 from public.store_numbers where partner_id = r.partner_id and machine_no is not null and valid_to is null) then
    return 0;   -- a store from before the Btn. IDs: nothing to update
  end if;
  for it in select * from jsonb_array_elements(r.items) loop
    i := i + 1;
    if r.target is not null then
      if i > 1 then exit; end if;
      v_machine := p_machine_no;
    else
      select machine_no into v_machine from (select distinct machine_no from public.store_numbers
        where partner_id = r.partner_id and machine_no is not null and valid_to is null order by machine_no offset i - 1 limit 1) m;
    end if;
    if v_machine is null or not exists (select 1 from public.store_numbers where partner_id = r.partner_id and machine_no = v_machine and valid_to is null) then
      raise exception 'machine not found for this settings change';
    end if;
    for b in 1..2 loop
      v := private.item_value(it, b - 1);
      update public.store_numbers set value = v, discount_code = private.value_code(v)
       where partner_id = r.partner_id and machine_no = v_machine and button = b and valid_to is null;
    end loop;
    v_n := v_n + 1;
  end loop;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'apply_button_values', 'machine_request', p_request::text, jsonb_build_object('machines', v_n, 'machine_no', p_machine_no));
  return v_n;
end;
$function$;
revoke all on function public.apply_button_values(bigint, integer) from public, anon;
grant execute on function public.apply_button_values(bigint, integer) to authenticated, service_role;

-- 7. Invoice line and portal label for 全額無料 and for a button without a value. Both functions are
--    changed in place from what the database holds, so everything else in them (flat-fee checks, loaner
--    line) stays as it is.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('public.create_monthly_drafts(date,date,date,bigint)'::regprocedure);
  if position('全額無料・割引実額' in d) = 0 then
    n := replace(d,
      $a$'駐車場利用料金（認証額' || to_char(l.unit_yen, 'FM999,999,999') || '円・割引実額）'$a$,
      $b$case when l.code = 'full' then '駐車場利用料金（全額無料・割引実額）' when l.code is null then '駐車場利用料金（割引実額）' else '駐車場利用料金（認証額' || to_char(l.unit_yen, 'FM999,999,999') || '円・割引実額）' end$b$);
    if n = d then raise exception 'create_monthly_drafts: the invoice line text was not found'; end if;
    execute n;
  end if;
  d := pg_get_functiondef('public.my_validations(date,date)'::regprocedure);
  if position('so.loan_store_no is null' in d) = 0 then
    n := replace(d, $a$coalesce(d.label, '代替機')$a$, $b$coalesce(d.label, case when so.loan_store_no is null then '未設定' else '代替機' end)$b$);
    if n = d then raise exception 'my_validations: the label was not found'; end if;
    execute n;
  end if;
end;
$do$;
