-- Flat-fee partners (owner, 2026-12-02).
-- Some partners pay a fixed monthly fee instead of rule B (sum of the discounts actually taken off):
-- マツモトキヨシ (fixed amount), ザ・ダイソー (spaces × unit price), and 郵便局 (fee under negotiation).
--   flat_fee_contracts: per partner, the months the contract covers (from_month to to_month, both
--                       included; to_month null = no end) and the fee before tax: either monthly_yen, or
--                       spaces × unit_yen. show_usage = the partner sees its validator usage in the portal.
-- Invoices: same schedule as rule B (first working day, due on the working day closest to the 25th).
-- One line 駐車場定額利用料（YYYY年M月分）, tax included = fee before tax + 10% (cut down to the yen).
-- Rule B: in a month covered by a flat-fee contract, the partner's store IDs (its own and loaners) are not
-- billed per use. Admin still sees the real usage (monthly_charge.validation_count / gross_yen).
-- Contracts cover whole months. Changing a contract does not change invoices already made.

create table if not exists public.flat_fee_contracts (
  id bigint generated always as identity primary key,
  partner_id uuid not null references public.partners (id),
  from_month date not null check (from_month = date_trunc('month', from_month)::date),
  to_month date check (to_month is null or (to_month = date_trunc('month', to_month)::date and to_month >= from_month)),
  monthly_yen int check (monthly_yen is null or monthly_yen > 0),   -- before tax
  spaces int check (spaces is null or spaces > 0),
  unit_yen int check (unit_yen is null or unit_yen > 0),            -- per space per month, before tax
  show_usage boolean not null default false,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid,
  check ((monthly_yen is not null and spaces is null and unit_yen is null)
      or (monthly_yen is null and spaces is not null and unit_yen is not null)),
  constraint flat_fee_contracts_no_overlap
    exclude using gist (partner_id with =, daterange(from_month, (to_month + interval '1 month')::date, '[)') with &&)
);
create index if not exists flat_fee_contracts_partner on public.flat_fee_contracts (partner_id);

alter table public.flat_fee_contracts enable row level security;
drop policy if exists flat_fee_contracts_read on public.flat_fee_contracts;
create policy flat_fee_contracts_read on public.flat_fee_contracts for select to authenticated
  using ((select private.is_admin()) or partner_id = (select private.my_partner_id()));
revoke all on public.flat_fee_contracts from anon;
revoke insert, update, delete on public.flat_fee_contracts from authenticated;

-- The contract covering a month, with its fee before tax (fee_yen) and tax included (total_yen).
create or replace function private.flat_fee_for(p_partner uuid, p_month date)
returns table (id bigint, fee_yen int, total_yen int, spaces int, unit_yen int, show_usage boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, f.fee, (f.fee * 11 / 10)::int, c.spaces, c.unit_yen, c.show_usage
    from public.flat_fee_contracts c
    cross join lateral (select coalesce(c.monthly_yen, c.spaces * c.unit_yen) as fee) f
   where c.partner_id = p_partner
     and c.from_month <= date_trunc('month', p_month)::date
     and (c.to_month is null or c.to_month >= date_trunc('month', p_month)::date);
$$;
create or replace function private.flat_fee_yen(p_partner uuid, p_month date) returns int
language sql stable security definer set search_path = '' as $$
  select f.total_yen from private.flat_fee_for(p_partner, p_month) f;
$$;
revoke all on function private.flat_fee_for(uuid, date), private.flat_fee_yen(uuid, date) from public, anon;
grant execute on function private.flat_fee_for(uuid, date), private.flat_fee_yen(uuid, date) to authenticated, service_role;

-- ---------------------------------------------------------------- admin functions
create or replace function public.save_flat_fee_contract(p_id bigint, p_partner uuid, p_from date, p_to date,
  p_monthly_yen int, p_spaces int, p_unit_yen int, p_show_usage boolean, p_note text) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_id is null then
    insert into public.flat_fee_contracts (partner_id, from_month, to_month, monthly_yen, spaces, unit_yen, show_usage, note, updated_by)
    values (p_partner, date_trunc('month', p_from)::date, date_trunc('month', p_to)::date, p_monthly_yen, p_spaces, p_unit_yen,
            coalesce(p_show_usage, false), nullif(trim(p_note), ''), auth.uid())
    returning id into v_id;
  else
    select to_jsonb(c) into v_before from public.flat_fee_contracts c where id = p_id for update;
    if v_before is null then raise exception 'contract not found'; end if;
    update public.flat_fee_contracts
       set from_month = date_trunc('month', p_from)::date, to_month = date_trunc('month', p_to)::date,
           monthly_yen = p_monthly_yen, spaces = p_spaces, unit_yen = p_unit_yen,
           show_usage = coalesce(p_show_usage, false), note = nullif(trim(p_note), ''),
           updated_at = now(), updated_by = auth.uid()
     where id = p_id;
    v_id := p_id;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when p_id is null then 'add_flat_fee_contract' else 'update_flat_fee_contract' end,
          'flat_fee_contract', v_id::text, jsonb_build_object('before', v_before, 'partner_id', p_partner,
          'from', p_from, 'to', p_to, 'monthly_yen', p_monthly_yen, 'spaces', p_spaces, 'unit_yen', p_unit_yen,
          'show_usage', p_show_usage, 'note', p_note));
  return v_id;
end;
$$;

-- Delete a contract entered by mistake. Invoices already made are not changed.
create or replace function public.delete_flat_fee_contract(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  delete from public.flat_fee_contracts c where id = p_id returning to_jsonb(c) into v_before;
  if v_before is null then raise exception 'contract not found'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'delete_flat_fee_contract', 'flat_fee_contract', p_id::text, jsonb_build_object('before', v_before));
end;
$$;

revoke all on function public.save_flat_fee_contract(bigint, uuid, date, date, int, int, int, boolean, text),
  public.delete_flat_fee_contract(bigint) from public, anon;
grant execute on function public.save_flat_fee_contract(bigint, uuid, date, date, int, int, int, boolean, text),
  public.delete_flat_fee_contract(bigint) to authenticated;

-- ---------------------------------------------------------------- charge, invoices, portal
-- monthly_charge: for a month covered by a flat-fee contract, total_yen is the flat fee (tax included);
-- validation_count and gross_yen are the real usage, shown to admin, and to the partner only when
-- show_usage is on.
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
      and not v.excluded
      and (v.paid_at at time zone 'Asia/Tokyo') >= date_trunc('month', p_month)
      and (v.paid_at at time zone 'Asia/Tokyo') < date_trunc('month', p_month) + interval '1 month'
  ),
  who as (
    select ((select private.is_admin()) or coalesce((select auth.role()), '') = 'service_role') as staff,
           p_partner = (select private.my_partner_id()) as own
  ),
  flat as (select f.total_yen, f.show_usage from private.flat_fee_for(p_partner, p_month) f)
  select case when f.total_yen is not null and not w.staff and not f.show_usage then 0 else u.n end,
         case when f.total_yen is not null and not w.staff and not f.show_usage then 0 else u.amount end,
         0::numeric,
         coalesce(f.total_yen, u.amount)
    from usage u cross join who w left join flat f on true
   where w.staff or w.own;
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
  -- Flat-fee partners (owner, 2026-12-02). v_flat_month is the month whose flat fee goes on this run's invoice.
  v_flat_month date := v_month;
  v_flat_usage boolean; v_flat record;
begin
  if not private.admin_or_service() then raise exception 'admin only'; end if;
  perform pg_advisory_xact_lock(hashtext('monthly_drafts'));
  if exists (select 1 from public.billing_runs where month = v_month) then return 0; end if;

  for r in
    select p.id, p.partner_code from public.partners p
     where (exists (select 1 from private.store_owners so where so.partner_id = p.id
                     and so.from_day < v_end and (so.to_day is null or so.to_day > v_month))
            or exists (select 1 from public.billing_adjustments ba where ba.partner_id = p.id and ba.kind = 'shortfall'
                        and ba.applied_yen < ba.amount_yen)
            or private.flat_fee_yen(p.id, v_flat_month) is not null)
       and not exists (select 1 from public.invoices i where i.partner_id = p.id and i.kind = 'monthly'
                        and i.period_month = v_month and i.status <> 'cancelled')
     order by p.partner_code
  loop
    -- A partner with a flat-fee contract for the month is not billed per use (rule B) for that month: its
    -- validator discounts are covered by the flat fee, otherwise it would be billed twice.
    v_flat_usage := private.flat_fee_yen(r.id, v_month) is not null;
    select * into v_flat from private.flat_fee_for(r.id, v_flat_month);
    if v_flat_usage then
      v_n := 0; v_gross := 0; v_rate := 0; v_total := 0;
    else
      select c.validation_count, c.gross_yen, c.volume_rate, c.total_yen into v_n, v_gross, v_rate, v_total
        from public.monthly_charge(r.id, v_month) c;
      v_n := coalesce(v_n, 0); v_total := coalesce(v_total, 0); v_gross := coalesce(v_gross, 0);
    end if;
    if v_flat.total_yen is not null then v_total := v_total + v_flat.total_yen; end if;
    select coalesce(sum(amount_yen - applied_yen), 0) into v_short from public.billing_adjustments
     where partner_id = r.id and kind = 'shortfall' and applied_yen < amount_yen;
    if v_n = 0 and v_short = 0 and v_flat.total_yen is null then continue; end if;   -- nothing to bill

    insert into public.invoices (invoice_no, partner_id, kind, period_month, status, validation_count, gross_yen,
                                 volume_rate, total_yen, tax_yen, issued_on, due_on)
    values ('DRAFT-' || replace(gen_random_uuid()::text, '-', ''), r.id, 'monthly', v_month, 'draft', v_n, v_gross,
            coalesce(v_rate, 0), v_total, floor(v_total * 10 / 110.0)::int, p_issued, p_due)
    returning id into v_inv;
    if v_flat.total_yen is not null then
      insert into public.invoice_lines (invoice_id, description, discount_code, quantity, unit_yen, amount_yen)
      values (v_inv, '駐車場定額利用料（' || to_char(v_flat_month, 'YYYY"年"FMMM"月分"')
                     || case when v_flat.spaces is not null
                             then '・' || v_flat.spaces || '台×月額' || to_char(v_flat.unit_yen, 'FM999,999,999') || '円（税抜）'
                             else '' end || '）',
              null, 1, v_flat.total_yen, v_flat.total_yen);
    end if;
    -- Rule B (owner, 2026-11-29): one line per validation value; the amount is the sum of the ParkingWeb
    -- 割引額 actually taken off the fees. No unit price (the amount is not count × value), no volume discount.
    for l in
      select d.code, d.unit_yen, so.loan_store_no, sum(v.quantity)::int as qty, sum(v.discount_yen)::int as amt
        from public.validations v
        join private.store_owners so on so.store_no = v.store_no
         and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
         and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
        left join public.discount_types d on d.code = so.discount_code
       where so.partner_id = r.id and not v.excluded and not v_flat_usage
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


-- Flat-fee partners see their own usage only when show_usage is on.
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
    -- Flat-fee partners see their usage only when the contract says so (owner, 2026-12-02).
    and not exists (select 1 from private.flat_fee_for(so.partner_id, (v.paid_at at time zone 'Asia/Tokyo')::date) f
                     where not f.show_usage)
  order by v.paid_at;
$$;
revoke all on function public.my_validations(date, date) from public, anon;
grant execute on function public.my_validations(date, date) to authenticated;

