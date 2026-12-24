-- Rolled back in the code (owner, 2026-12-24 22:48 JST: "roll back to yen tickets"). The site no longer offers or
-- writes 't1'..'t3'; this file stays because it was run on the database, and what it allows is unused.
-- Time tickets (owner, 2026-12-24): a button covers the first 1, 2 or 3 hours of the stay from entry. The shop
-- pays the yen actually taken off (ParkingWeb 割引額, as for every button under rule B); charging starts again
-- after those hours (Kimura-san, Amano, via the owner). Stored on a button as 't1', 't2', 't3'.
-- Written from the functions as they are in the database (pg_get_functiondef, 2026-12-24); only the parts
-- marked "time ticket" change. The flat-fee checks of create_monthly_drafts stay as they are.

-- 1. A button value may be 't1', 't2' or 't3'
alter table public.store_numbers drop constraint if exists store_numbers_value_check;
alter table public.store_numbers add constraint store_numbers_value_check
  check (value is null or value = 'full' or value ~ '^[1-9][0-9]*$' or value ~ '^t[1-3]$');

-- 2. Their discount types, so the portal and invoices can name them (no fixed amount: 0, like 全額無料).
--    The codes 1h/2h/3h are the old paper-ticket discounts and stay as they are.
insert into public.discount_types (code, label, hours, unit_yen, sort, listed)
values ('t1', '1時間', 1, 0, 91, false),
       ('t2', '2時間', 2, 0, 92, false),
       ('t3', '3時間', 3, 0, 93, false)
on conflict (code) do nothing;

-- 3. The discount type of a button value: a time ticket is its own code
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
  if p_value ~ '^t[1-3]$' then return p_value; end if;   -- time ticket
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

-- 4. Monthly invoice drafts: a time ticket's line reads 「駐車場利用料金（3時間・割引実額）」
create or replace function public.create_monthly_drafts(p_month date, p_issued date, p_due date, p_import_run bigint)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_month date := date_trunc('month', p_month)::date;
  v_end date := (date_trunc('month', p_month) + interval '1 month')::date;
  r record; l record; a record;
  v_inv uuid; v_n int; v_gross int; v_rate numeric; v_total int; v_count int := 0;
  v_adj int; v_take int; v_short int; v_excess int;
  v_flat boolean;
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
    -- Flat-fee partners (owner, 2026-12-02): in a month covered by a flat-fee contract the partner's store IDs
    -- (loaners included) are not billed per use; the flat fee itself is paid by transfer, without an invoice.
    v_flat := private.flat_fee_yen(r.id, v_month) is not null;
    if v_flat then
      v_n := 0; v_gross := 0; v_rate := 0; v_total := 0;
    else
      select c.validation_count, c.gross_yen, c.volume_rate, c.total_yen into v_n, v_gross, v_rate, v_total
        from public.monthly_charge(r.id, v_month) c;
      v_n := coalesce(v_n, 0); v_total := coalesce(v_total, 0); v_gross := coalesce(v_gross, 0);
    end if;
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
      select d.code, d.unit_yen, d.label, (so.loan_store_no is not null) as loaner, sum(v.quantity)::int as qty, sum(v.discount_yen)::int as amt
        from public.validations v
        join private.store_owners so on so.store_no = v.store_no
         and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
         and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
        left join public.discount_types d on d.code = so.discount_code
       where so.partner_id = r.id and not v.excluded and not v_flat
         and (v.paid_at at time zone 'Asia/Tokyo') >= v_month
         and (v.paid_at at time zone 'Asia/Tokyo') < v_end
       group by d.code, d.unit_yen, d.label, (so.loan_store_no is not null)
       order by (so.loan_store_no is not null), d.unit_yen
    loop
      if l.loaner then
        -- Suzue's machine lent to this shop while its own is repaired: one line for all of them, without
        -- the machine's store ID, an internal number the shop does not know (owner, 2026-12-02).
        insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
        values (v_inv, '駐車場利用料金（代替機・割引実額）', null, l.qty, null, l.amt);
      else
        insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
        values (v_inv, case when l.code = 'full' then '駐車場利用料金（全額無料・割引実額）'
                            when l.code ~ '^t[1-3]$' then '駐車場利用料金（' || l.label || '・割引実額）'   -- time ticket
                            when l.code is null then '駐車場利用料金（割引実額）'
                            else '駐車場利用料金（認証額' || to_char(l.unit_yen, 'FM999,999,999') || '円・割引実額）' end, l.code, l.qty, null, l.amt);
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
