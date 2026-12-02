-- Flat-fee partners, correction (owner, 2026-12-02): the flat fee needs no invoice. The partner transfers
-- the contract amount to 鈴江's account every month, and the admin confirms each month's transfer.
--   flat_fee_receipts: one row per partner and month (the month the transfer is for) once confirmed:
--                      day received, amount received, note.
--   create_monthly_drafts: no flat-fee line any more; it still leaves out the per-use (rule B) billing of a
--                      partner in the months its flat-fee contract covers. Also restores that rule, and the
--                      usage hiding in my_validations, which 20261202000300_loaner_invoice_line.sql replaced.
-- Safe to run twice.

create table if not exists public.flat_fee_receipts (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.partners (id),
  period_month date not null check (period_month = date_trunc('month', period_month)::date),
  received_on date not null,
  amount_yen int not null check (amount_yen > 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  unique (partner_id, period_month)
);
alter table public.flat_fee_receipts enable row level security;
drop policy if exists flat_fee_receipts_read on public.flat_fee_receipts;
create policy flat_fee_receipts_read on public.flat_fee_receipts for select to authenticated
  using ((select private.is_admin()) or partner_id = (select private.my_partner_id()));
revoke all on public.flat_fee_receipts from anon;
revoke insert, update, delete on public.flat_fee_receipts from authenticated;

-- Confirm (or correct) the transfer for one month.
create or replace function public.confirm_flat_fee_receipt(p_partner uuid, p_month date, p_received_on date,
  p_amount_yen int, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select to_jsonb(r) into v_before from public.flat_fee_receipts r
   where partner_id = p_partner and period_month = date_trunc('month', p_month)::date;
  insert into public.flat_fee_receipts (partner_id, period_month, received_on, amount_yen, note, updated_by)
  values (p_partner, date_trunc('month', p_month)::date, p_received_on, p_amount_yen, nullif(trim(p_note), ''), auth.uid())
  on conflict (partner_id, period_month) do update
    set received_on = excluded.received_on, amount_yen = excluded.amount_yen, note = excluded.note,
        updated_at = now(), updated_by = auth.uid()
  returning id into v_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'confirm_flat_fee_receipt', 'flat_fee_receipt', v_id::text,
          jsonb_build_object('before', v_before, 'partner_id', p_partner, 'month', p_month,
          'received_on', p_received_on, 'amount_yen', p_amount_yen, 'note', p_note));
  return v_id;
end;
$$;

-- Undo a confirmation entered by mistake.
create or replace function public.delete_flat_fee_receipt(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  delete from public.flat_fee_receipts r where id = p_id returning to_jsonb(r) into v_before;
  if v_before is null then raise exception 'receipt not found'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'delete_flat_fee_receipt', 'flat_fee_receipt', p_id::text, jsonb_build_object('before', v_before));
end;
$$;
revoke all on function public.confirm_flat_fee_receipt(uuid, date, date, int, text), public.delete_flat_fee_receipt(bigint) from public, anon;
grant execute on function public.confirm_flat_fee_receipt(uuid, date, date, int, text), public.delete_flat_fee_receipt(bigint) to authenticated;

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
      select d.code, d.unit_yen, (so.loan_store_no is not null) as loaner, sum(v.quantity)::int as qty, sum(v.discount_yen)::int as amt
        from public.validations v
        join private.store_owners so on so.store_no = v.store_no
         and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
         and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
        left join public.discount_types d on d.code = so.discount_code
       where so.partner_id = r.id and not v.excluded and not v_flat
         and (v.paid_at at time zone 'Asia/Tokyo') >= v_month
         and (v.paid_at at time zone 'Asia/Tokyo') < v_end
       group by d.code, d.unit_yen, (so.loan_store_no is not null)
       order by (so.loan_store_no is not null), d.unit_yen
    loop
      if l.loaner then
        -- Suzue's machine lent to this shop while its own is repaired: one line for all of them, without
        -- the machine's store ID, an internal number the shop does not know (owner, 2026-12-02).
        insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
        values (v_inv, '駐車場利用料金（代替機・割引実額）', null, l.qty, null, l.amt);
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


-- Flat-fee partners see their own usage only when show_usage is on (the 代替機 label of the loaner SQL kept).
create or replace function public.my_validations(p_from date, p_to date)
returns table (id bigint, store_no int, discount_label text, unit_yen int, paid_at timestamptz, entered_at timestamptz, quantity int, discount_yen int)
language sql stable security definer set search_path = '' as $$
  select v.id, v.store_no, coalesce(d.label, '代替機'), d.unit_yen, v.paid_at, v.entered_at, v.quantity, v.discount_yen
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
    -- Flat-fee partners see their usage only when the contract says so (owner, 2026-12-02).
    and not exists (select 1 from private.flat_fee_for(so.partner_id, (v.paid_at at time zone 'Asia/Tokyo')::date) f
                     where not f.show_usage)
  order by v.paid_at;
$$;
revoke all on function public.my_validations(date, date) from public, anon;
grant execute on function public.my_validations(date, date) to authenticated;

