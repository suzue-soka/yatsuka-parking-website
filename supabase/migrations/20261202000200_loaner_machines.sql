-- Loaner validation machines (owner, 2026-12-02).
-- 鈴江 owns validation machines that it lends to a partner store while the store's own machine is
-- being repaired. Each loaner has its own store ID (店No.) in the ParkingWeb data. What is used with a
-- loaner goes on the invoice of the store that has it, until 鈴江 collects it.
--   loaner_machines: the register of loaner machines, entered by hand in the admin (store ID, model,
--                    serial number, button values, note). Store IDs are not fixed in code.
--   machine_loans:   which store had which loaner, from the lending day to the collection day.
-- A validation row belongs to a loan when its payment date (精算日時, Japan time) is on or after the
-- lending day and on or before the collection day (both days included). This is the same date rule
-- the store IDs of the stores themselves use (store_numbers). A loaner can be at one store at a time.
-- Validations under a loaner ID on a day with no loan stay unbilled and are listed by billing_checks.

create table if not exists public.loaner_machines (
  store_no int primary key check (store_no > 0),
  model text,
  serial_no text,
  button1_yen int check (button1_yen is null or button1_yen > 0),
  button2_yen int check (button2_yen is null or button2_yen > 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);

create table if not exists public.machine_loans (
  id bigint generated always as identity primary key,
  store_no int not null references public.loaner_machines (store_no),
  partner_id uuid not null references public.partners (id),
  lent_on date not null,
  returned_on date,                       -- collection day, included; null = still at the store
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check (returned_on is null or returned_on >= lent_on),
  constraint machine_loans_one_store_at_a_time
    exclude using gist (store_no with =, daterange(lent_on, returned_on, '[]') with &&)
);
create index if not exists machine_loans_partner_id on public.machine_loans (partner_id);

alter table public.loaner_machines enable row level security;
alter table public.machine_loans enable row level security;
drop policy if exists loaner_machines_admin on public.loaner_machines;
create policy loaner_machines_admin on public.loaner_machines for select to authenticated using ((select private.is_admin()));
drop policy if exists machine_loans_admin on public.machine_loans;
create policy machine_loans_admin on public.machine_loans for select to authenticated using ((select private.is_admin()));
revoke all on public.loaner_machines, public.machine_loans from anon;
revoke insert, update, delete on public.loaner_machines, public.machine_loans from authenticated;

-- A store ID is either a store's own or a loaner's, never both.
create or replace function private.store_no_not_both() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'loaner_machines' then
    if exists (select 1 from public.store_numbers where store_no = new.store_no) then
      raise exception '店No.% is already a partner store''s own store ID', new.store_no;
    end if;
  elsif exists (select 1 from public.loaner_machines where store_no = new.store_no) then
    raise exception '店No.% is a loaner machine', new.store_no;
  end if;
  return new;
end;
$$;
drop trigger if exists loaner_store_no_free on public.loaner_machines;
create trigger loaner_store_no_free before insert or update of store_no on public.loaner_machines
  for each row execute function private.store_no_not_both();
drop trigger if exists store_no_not_loaner on public.store_numbers;
create trigger store_no_not_loaner before insert or update of store_no on public.store_numbers
  for each row execute function private.store_no_not_both();

-- Who a store ID belongs to on a given day: the stores' own IDs and the loans.
-- to_day is exclusive (a loan's collection day + 1). loan_store_no is set only for loans.
create or replace view private.store_owners as
  select sn.store_no, sn.partner_id, sn.discount_code, sn.valid_from as from_day, sn.valid_to as to_day,
         null::int as loan_store_no
    from public.store_numbers sn
  union all
  select l.store_no, l.partner_id, null::text, l.lent_on, l.returned_on + 1, l.store_no
    from public.machine_loans l;
revoke all on private.store_owners from public, anon, authenticated;

-- ---------------------------------------------------------------- admin functions
create or replace function public.save_loaner_machine(p_store_no int, p_model text, p_serial_no text,
  p_button1_yen int, p_button2_yen int, p_note text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_new boolean;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  v_new := not exists (select 1 from public.loaner_machines where store_no = p_store_no);
  insert into public.loaner_machines (store_no, model, serial_no, button1_yen, button2_yen, note, updated_by)
  values (p_store_no, nullif(trim(p_model), ''), nullif(trim(p_serial_no), ''), p_button1_yen, p_button2_yen,
          nullif(trim(p_note), ''), auth.uid())
  on conflict (store_no) do update
    set model = excluded.model, serial_no = excluded.serial_no, button1_yen = excluded.button1_yen,
        button2_yen = excluded.button2_yen, note = excluded.note, updated_at = now(), updated_by = auth.uid();
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when v_new then 'add_loaner_machine' else 'update_loaner_machine' end, 'loaner_machine',
          p_store_no::text, jsonb_build_object('model', p_model, 'serial_no', p_serial_no,
          'button1_yen', p_button1_yen, 'button2_yen', p_button2_yen, 'note', p_note));
end;
$$;

-- Only a loaner that was never lent can be removed (its loans are part of past invoices).
create or replace function public.remove_loaner_machine(p_store_no int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if exists (select 1 from public.machine_loans where store_no = p_store_no) then
    raise exception 'this loaner has loans on record';
  end if;
  delete from public.loaner_machines where store_no = p_store_no;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'remove_loaner_machine', 'loaner_machine', p_store_no::text, '{}'::jsonb);
end;
$$;

-- Add a loan (p_id null) or change one. p_returned_on null = still at the store.
create or replace function public.save_machine_loan(p_id bigint, p_store_no int, p_partner uuid,
  p_lent_on date, p_returned_on date, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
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
$$;

-- Delete a loan entered by mistake. Invoices already made are not changed.
create or replace function public.delete_machine_loan(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  delete from public.machine_loans l where id = p_id returning to_jsonb(l) into v_before;
  if v_before is null then raise exception 'loan not found'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'delete_machine_loan', 'machine_loan', p_id::text, jsonb_build_object('before', v_before));
end;
$$;

revoke all on function public.save_loaner_machine(int, text, text, int, int, text), public.remove_loaner_machine(int),
  public.save_machine_loan(bigint, int, uuid, date, date, text), public.delete_machine_loan(bigint) from public, anon;
grant execute on function public.save_loaner_machine(int, text, text, int, int, text), public.remove_loaner_machine(int),
  public.save_machine_loan(bigint, int, uuid, date, date, text), public.delete_machine_loan(bigint) to authenticated;

-- ---------------------------------------------------------------- billing reads the loans too
create or replace function public.monthly_charge(p_partner uuid, p_month date)
returns table (validation_count int, gross_yen int, volume_rate numeric, total_yen int)
language sql stable security definer set search_path = '' as $$
  with usage as (
    select coalesce(sum(v.quantity), 0)::int as n,
           coalesce(sum(v.discount_yen), 0)::int as amount
    from public.validations v
    join private.store_owners so
      on so.store_no = v.store_no
     and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
     and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
    where so.partner_id = p_partner
      and ((select private.is_admin()) or p_partner = (select private.my_partner_id()) or coalesce((select auth.role()), '') = 'service_role')
      and not v.excluded
      and (v.paid_at at time zone 'Asia/Tokyo') >= date_trunc('month', p_month)
      and (v.paid_at at time zone 'Asia/Tokyo') < date_trunc('month', p_month) + interval '1 month'
  )
  select u.n, u.amount, 0::numeric, u.amount from usage u;
$$;
revoke all on function public.monthly_charge(uuid, date) from public, anon;
grant execute on function public.monthly_charge(uuid, date) to authenticated, service_role;

create or replace function public.create_monthly_drafts(p_month date, p_issued date, p_due date, p_import_run bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_end date := (date_trunc('month', p_month) + interval '1 month')::date;
  r record; l record; a record;
  v_inv uuid; v_n int; v_gross int; v_rate numeric; v_total int; v_count int := 0;
  v_adj int; v_take int; v_short int; v_excess int;
begin
  if not private.admin_or_service() then raise exception 'admin only'; end if;
  perform pg_advisory_xact_lock(hashtext('monthly_drafts'));
  if exists (select 1 from public.billing_runs where month = v_month) then return 0; end if;

  for r in
    select p.id, p.partner_code from public.partners p
     where (exists (select 1 from private.store_owners so where so.partner_id = p.id
                     and so.from_day < v_end and (so.to_day is null or so.to_day > v_month))
            or exists (select 1 from public.billing_adjustments ba where ba.partner_id = p.id and ba.kind = 'shortfall'
                        and ba.applied_yen < ba.amount_yen))
       and not exists (select 1 from public.invoices i where i.partner_id = p.id and i.kind = 'monthly'
                        and i.period_month = v_month and i.status <> 'cancelled')
     order by p.partner_code
  loop
    select c.validation_count, c.gross_yen, c.volume_rate, c.total_yen into v_n, v_gross, v_rate, v_total
      from public.monthly_charge(r.id, v_month) c;
    v_n := coalesce(v_n, 0); v_total := coalesce(v_total, 0); v_gross := coalesce(v_gross, 0);
    select coalesce(sum(amount_yen - applied_yen), 0) into v_short from public.billing_adjustments
     where partner_id = r.id and kind = 'shortfall' and applied_yen < amount_yen;
    if v_n = 0 and v_short = 0 then continue; end if;   -- nothing to bill

    insert into public.invoices (invoice_no, partner_id, kind, period_month, status, validation_count, gross_yen,
                                 volume_rate, total_yen, tax_yen, issued_on, due_on)
    values ('DRAFT-' || replace(gen_random_uuid()::text, '-', ''), r.id, 'monthly', v_month, 'draft', v_n, v_gross,
            coalesce(v_rate, 0), v_total, floor(v_total * 10 / 110.0)::int, p_issued, p_due)
    returning id into v_inv;
    -- Rule B (owner, 2026-11-29): one line per validation value; the amount is the sum of the ParkingWeb
    -- 割引額 actually taken off the fees. No unit price (the amount is not count × value), no volume discount.
    for l in
      select d.code, d.unit_yen, so.loan_store_no, sum(v.quantity)::int as qty, sum(v.discount_yen)::int as amt
        from public.validations v
        join private.store_owners so on so.store_no = v.store_no
         and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
         and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
        left join public.discount_types d on d.code = so.discount_code
       where so.partner_id = r.id and not v.excluded
         and (v.paid_at at time zone 'Asia/Tokyo') >= v_month
         and (v.paid_at at time zone 'Asia/Tokyo') < v_end
       group by d.code, d.unit_yen, so.loan_store_no
       order by so.loan_store_no nulls first, d.unit_yen
    loop
      if l.loan_store_no is not null then
        -- Suzue's loaner machine lent to this shop (owner, 2026-12-02): one line per loaner 店No.
        insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
        values (v_inv, '駐車場利用料金（貸出機 店No.' || l.loan_store_no || '・割引実額）', null, l.qty, null, l.amt);
      else
        insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
        values (v_inv, '駐車場利用料金（認証額' || to_char(l.unit_yen, 'FM999,999,999') || '円・割引実額）', l.code, l.qty, null, l.amt);
      end if;
    end loop;

    -- Carried amounts (対象外, outside the tax base)
    v_adj := 0;
    for a in select ba.*, i.invoice_no from public.billing_adjustments ba join public.invoices i on i.id = ba.source_invoice_id
              where ba.partner_id = r.id and ba.kind = 'shortfall' and ba.applied_yen < ba.amount_yen order by ba.id loop
      v_take := a.amount_yen - a.applied_yen;
      insert into public.invoice_lines (invoice_id, description, quantity, unit_yen, amount_yen, tax_exempt, adjustment_id)
      values (v_inv, '前回ご請求の不足額（' || a.invoice_no || '）', 1, v_take, v_take, true, a.id);
      update public.billing_adjustments set applied_yen = applied_yen + v_take where id = a.id;
      v_adj := v_adj + v_take;
    end loop;
    v_excess := v_total + v_adj;   -- what can still be offset (never below 0)
    for a in select ba.*, i.invoice_no from public.billing_adjustments ba join public.invoices i on i.id = ba.source_invoice_id
              where ba.partner_id = r.id and ba.kind = 'excess' and ba.applied_yen < ba.amount_yen order by ba.id loop
      exit when v_excess <= 0;
      v_take := least(a.amount_yen - a.applied_yen, v_excess);
      insert into public.invoice_lines (invoice_id, description, quantity, unit_yen, amount_yen, tax_exempt, adjustment_id)
      values (v_inv, '前回お支払いの過入金分（' || a.invoice_no || '）', 1, -v_take, -v_take, true, a.id);
      update public.billing_adjustments set applied_yen = applied_yen + v_take where id = a.id;
      v_adj := v_adj - v_take;
      v_excess := v_excess - v_take;
    end loop;
    if v_adj <> 0 then
      update public.invoices set total_yen = v_total + v_adj, adjust_yen = v_adj where id = v_inv;
    end if;
    v_count := v_count + 1;
  end loop;

  insert into public.billing_runs (month, drafts, import_run_id) values (v_month, v_count, p_import_run);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'create_monthly_drafts', 'billing_run', v_month::text,
          jsonb_build_object('drafts', v_count, 'issued', p_issued, 'due', p_due, 'import_run', p_import_run));
  return v_count;
end;
$function$;

-- The store sees what was used with a loaner while it had it (label 貸出機, no validation value).
create or replace function public.my_validations(p_from date, p_to date)
returns table (id bigint, store_no int, discount_label text, unit_yen int, paid_at timestamptz, entered_at timestamptz, quantity int, discount_yen int)
language sql stable security definer set search_path = '' as $$
  select v.id, v.store_no, coalesce(d.label, '貸出機'), d.unit_yen, v.paid_at, v.entered_at, v.quantity, v.discount_yen
  from public.validations v
  join private.store_owners so
    on so.store_no = v.store_no
   and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
   and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
  left join public.discount_types d on d.code = so.discount_code
  where not v.excluded
    and so.partner_id = (select private.my_partner_id())
    and (v.paid_at at time zone 'Asia/Tokyo')::date >= p_from
    and (v.paid_at at time zone 'Asia/Tokyo')::date < p_to
  order by v.paid_at;
$$;
revoke all on function public.my_validations(date, date) from public, anon;
grant execute on function public.my_validations(date, date) to authenticated;

-- Checks before publishing: store IDs with validations on days they belong to no store (a loaner
-- used on a day with no loan on record shows up here too).
create or replace function public.billing_checks(p_month date)
returns table (missing_days date[], unknown_stores int[])
language sql stable security definer set search_path = '' as $$
  with m as (select date_trunc('month', p_month)::date as a, (date_trunc('month', p_month) + interval '1 month')::date as b),
  days as (select distinct (v.paid_at at time zone 'Asia/Tokyo')::date d from public.validations v, m
            where (v.paid_at at time zone 'Asia/Tokyo') >= m.a and (v.paid_at at time zone 'Asia/Tokyo') < m.b)
  select
    (select coalesce(array_agg(g::date order by g), '{}') from m, generate_series(m.a, m.b - 1, interval '1 day') g
      where g::date not in (select d from days)),
    (select coalesce(array_agg(distinct v.store_no order by v.store_no), '{}') from public.validations v, m
      where (v.paid_at at time zone 'Asia/Tokyo') >= m.a and (v.paid_at at time zone 'Asia/Tokyo') < m.b
        and not exists (select 1 from private.store_owners s where s.store_no = v.store_no
                         and (v.paid_at at time zone 'Asia/Tokyo')::date >= s.from_day
                         and (s.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < s.to_day)))
  where (select private.is_admin())
$$;
revoke all on function public.billing_checks(date) from public, anon;
grant execute on function public.billing_checks(date) to authenticated;
