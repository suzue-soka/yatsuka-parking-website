-- Rule B billing for monthly invoices (owner, 2026-11-29; the partners page has said so since that day).
-- A shop pays only what its QR tickets actually took off the parking fees: the sum of the ParkingWeb
-- 割引額 (validations.discount_yen) for the month, tax included. No count × value, no volume discount.
-- Replaces the count × unit_yen with 10/20/30% tiers rule of 20261115000200 / 20261117000300.
-- No monthly invoice had been drafted or issued when this was written (2026-11-30), so no issued
-- invoice changes. volume_tiers is left in place (nothing in billing reads it any more).

-- Rule B lines have no unit price: the amount is a sum of actual discounts, not quantity × price.
alter table public.invoice_lines alter column unit_yen drop not null;

-- Same columns as before so callers keep working: gross_yen = total_yen = Σ 割引額, volume_rate = 0.
create or replace function public.monthly_charge(p_partner uuid, p_month date)
returns table (validation_count int, gross_yen int, volume_rate numeric, total_yen int)
language sql stable security definer set search_path = '' as $$
  with usage as (
    select coalesce(sum(v.quantity), 0)::int as n,
           coalesce(sum(v.discount_yen), 0)::int as amount
    from public.validations v
    join public.store_numbers sn
      on sn.store_no = v.store_no
     and (v.paid_at at time zone 'Asia/Tokyo')::date >= sn.valid_from
     and (sn.valid_to is null or (v.paid_at at time zone 'Asia/Tokyo')::date < sn.valid_to)
    where sn.partner_id = p_partner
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
     where (exists (select 1 from public.store_numbers sn where sn.partner_id = p.id
                     and sn.valid_from < v_end and (sn.valid_to is null or sn.valid_to > v_month))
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
      select d.code, d.unit_yen, sum(v.quantity)::int as qty, sum(v.discount_yen)::int as amt
        from public.validations v
        join public.store_numbers sn on sn.store_no = v.store_no
         and (v.paid_at at time zone 'Asia/Tokyo')::date >= sn.valid_from
         and (sn.valid_to is null or (v.paid_at at time zone 'Asia/Tokyo')::date < sn.valid_to)
        join public.discount_types d on d.code = sn.discount_code
       where sn.partner_id = r.id and not v.excluded
         and (v.paid_at at time zone 'Asia/Tokyo') >= v_month
         and (v.paid_at at time zone 'Asia/Tokyo') < v_end
       group by d.code, d.unit_yen
       order by d.unit_yen
    loop
      insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
      values (v_inv, '駐車場利用料金（認証額' || to_char(l.unit_yen, 'FM999,999,999') || '円・割引実額）', l.code, l.qty, null, l.amt);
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

-- Partners see the actual 割引額 of their own validations (owner, 2026-11-30, reversing the
-- "never shown to partners" rule of 2026-11-15): under rule B it is what they are billed.
drop function if exists public.my_validations(date, date);
create function public.my_validations(p_from date, p_to date)
returns table (id bigint, store_no int, discount_label text, unit_yen int, paid_at timestamptz, entered_at timestamptz, quantity int, discount_yen int)
language sql stable security definer set search_path = '' as $$
  select v.id, v.store_no, d.label, d.unit_yen, v.paid_at, v.entered_at, v.quantity, v.discount_yen
  from public.validations v
  join public.store_numbers sn
    on sn.store_no = v.store_no
   and (v.paid_at at time zone 'Asia/Tokyo')::date >= sn.valid_from
   and (sn.valid_to is null or (v.paid_at at time zone 'Asia/Tokyo')::date < sn.valid_to)
  join public.discount_types d on d.code = sn.discount_code
  where not v.excluded
    and sn.partner_id = (select private.my_partner_id())
    and (v.paid_at at time zone 'Asia/Tokyo')::date >= p_from
    and (v.paid_at at time zone 'Asia/Tokyo')::date < p_to
  order by v.paid_at;
$$;
revoke all on function public.my_validations(date, date) from public, anon;
grant execute on function public.my_validations(date, date) to authenticated;
