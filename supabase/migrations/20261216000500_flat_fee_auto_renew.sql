-- Flat-fee contracts renew automatically (owner, 2026-12-16; flat-fee contract draft v4, Art. 7-2):
-- if neither side declares by notice_months before the end of a term that it wants to end the contract,
-- the contract renews for one more year, and so on each year.
--   auto_renew     the contract renews by itself; to_month is then the last month of the FIRST term.
--   notice_months  how many months before the end of a term the end must be declared (3 in the contract).
--   end_notice_on  the day one side declared the end (empty until then); end_notice_by: 'suzue' or 'partner'.
-- Nothing is written by a scheduled job: the last month in force is worked out each time it is read
-- (private.flat_fee_end here, effectiveTo in lib/flat-fee.js, same rule).
--   No end declared: the term moves on one year once its notice deadline has passed.
--   End declared on or before a term's deadline: the contract ends with that term.
-- A mid-term cancellation (Art. 7-3) is entered by hand: auto-renew off and the last month set.

alter table public.flat_fee_contracts
  add column if not exists auto_renew boolean not null default false,
  add column if not exists notice_months int not null default 3,
  add column if not exists end_notice_on date,
  add column if not exists end_notice_by text;

alter table public.flat_fee_contracts drop constraint if exists flat_fee_contracts_notice_months;
alter table public.flat_fee_contracts add constraint flat_fee_contracts_notice_months check (notice_months between 1 and 12);
alter table public.flat_fee_contracts drop constraint if exists flat_fee_contracts_end_notice_by;
alter table public.flat_fee_contracts add constraint flat_fee_contracts_end_notice_by
  check ((end_notice_on is null and end_notice_by is null) or (end_notice_on is not null and end_notice_by in ('suzue', 'partner')));
alter table public.flat_fee_contracts drop constraint if exists flat_fee_contracts_renew_needs_end;
alter table public.flat_fee_contracts add constraint flat_fee_contracts_renew_needs_end check (not auto_renew or to_month is not null);

-- Last month in force ('YYYY-MM-01'), or null for no end. p_today = today in JST.
-- The notice deadline of a term ending in month E is the last day of the month notice_months before E's end
-- (E = 2028-01 and 3 months: 2027-10-31).
create or replace function private.flat_fee_end(p_to date, p_auto boolean, p_notice int, p_notice_on date, p_today date)
returns date
language sql immutable set search_path = '' as $$
  select case
    when p_to is null or not coalesce(p_auto, false) then p_to
    else (select min(t.e)
            from (select (p_to + make_interval(years => k))::date as e from generate_series(0, 200) k) t
           where (t.e + interval '1 month' - make_interval(months => p_notice) - interval '1 day')::date
                 >= coalesce(p_notice_on, p_today))
  end;
$$;
revoke all on function private.flat_fee_end(date, boolean, int, date, date) from public, anon;
grant execute on function private.flat_fee_end(date, boolean, int, date, date) to authenticated, service_role;

-- The contract covering a month: from the live definition (pg_get_functiondef, 2026-12-16); only the end
-- check changes, to the last month after renewals. Same columns, so monthly_charge, create_monthly_drafts
-- and my_validations follow without change.
create or replace function private.flat_fee_for(p_partner uuid, p_month date)
returns table (id bigint, fee_yen int, total_yen int, spaces int, unit_yen int, show_usage boolean)
language sql stable security definer set search_path = '' as $$
  select c.id, f.fee, (f.fee * 11 / 10)::int, c.spaces, c.unit_yen, c.show_usage
    from public.flat_fee_contracts c
    cross join lateral (select coalesce(c.monthly_yen, c.spaces * c.unit_yen) as fee) f
   where c.partner_id = p_partner
     and c.from_month <= date_trunc('month', p_month)::date
     and (private.flat_fee_end(c.to_month, c.auto_renew, c.notice_months, c.end_notice_on,
                               (now() at time zone 'Asia/Tokyo')::date) is null
          or private.flat_fee_end(c.to_month, c.auto_renew, c.notice_months, c.end_notice_on,
                                  (now() at time zone 'Asia/Tokyo')::date) >= date_trunc('month', p_month)::date);
$$;

-- Save: from the live definition (pg_get_functiondef, 2026-12-16) plus the renewal fields. The old
-- 9-argument version is replaced; the new arguments have defaults, so the site keeps working until the
-- new code is merged. Two contracts of a shop may not overlap after renewals either.
drop function if exists public.save_flat_fee_contract(bigint, uuid, date, date, int, int, int, boolean, text);
create or replace function public.save_flat_fee_contract(p_id bigint, p_partner uuid, p_from date, p_to date,
  p_monthly_yen int, p_spaces int, p_unit_yen int, p_show_usage boolean, p_note text,
  p_auto_renew boolean default false, p_notice_months int default 3, p_end_notice_on date default null,
  p_end_notice_by text default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare v_id bigint; v_before jsonb; v_today date := (now() at time zone 'Asia/Tokyo')::date;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_id is null then
    insert into public.flat_fee_contracts (partner_id, from_month, to_month, monthly_yen, spaces, unit_yen, show_usage, note,
                                           auto_renew, notice_months, end_notice_on, end_notice_by, updated_by)
    values (p_partner, date_trunc('month', p_from)::date, date_trunc('month', p_to)::date, p_monthly_yen, p_spaces, p_unit_yen,
            coalesce(p_show_usage, false), nullif(trim(p_note), ''),
            coalesce(p_auto_renew, false), coalesce(p_notice_months, 3), p_end_notice_on, p_end_notice_by, auth.uid())
    returning id into v_id;
  else
    select to_jsonb(c) into v_before from public.flat_fee_contracts c where id = p_id for update;
    if v_before is null then raise exception 'contract not found'; end if;
    update public.flat_fee_contracts
       set from_month = date_trunc('month', p_from)::date, to_month = date_trunc('month', p_to)::date,
           monthly_yen = p_monthly_yen, spaces = p_spaces, unit_yen = p_unit_yen,
           show_usage = coalesce(p_show_usage, false), note = nullif(trim(p_note), ''),
           auto_renew = coalesce(p_auto_renew, false), notice_months = coalesce(p_notice_months, 3),
           end_notice_on = p_end_notice_on, end_notice_by = p_end_notice_by,
           updated_at = now(), updated_by = auth.uid()
     where id = p_id;
    v_id := p_id;
  end if;
  if exists (
    select 1
      from public.flat_fee_contracts a
      join public.flat_fee_contracts b on b.partner_id = a.partner_id and b.id <> a.id
     where a.id = v_id
       and daterange(a.from_month, (coalesce(private.flat_fee_end(a.to_month, a.auto_renew, a.notice_months, a.end_notice_on, v_today), 'infinity'::date) + interval '1 month')::date, '[)')
        && daterange(b.from_month, (coalesce(private.flat_fee_end(b.to_month, b.auto_renew, b.notice_months, b.end_notice_on, v_today), 'infinity'::date) + interval '1 month')::date, '[)')
  ) then
    raise exception 'flat-fee contracts overlap after renewal' using errcode = '23P01';
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when p_id is null then 'add_flat_fee_contract' else 'update_flat_fee_contract' end,
          'flat_fee_contract', v_id::text, jsonb_build_object('before', v_before, 'partner_id', p_partner,
          'from', p_from, 'to', p_to, 'monthly_yen', p_monthly_yen, 'spaces', p_spaces, 'unit_yen', p_unit_yen,
          'show_usage', p_show_usage, 'note', p_note, 'auto_renew', p_auto_renew, 'notice_months', p_notice_months,
          'end_notice_on', p_end_notice_on, 'end_notice_by', p_end_notice_by));
  return v_id;
end;
$$;

revoke all on function public.save_flat_fee_contract(bigint, uuid, date, date, int, int, int, boolean, text, boolean, int, date, text) from public, anon;
grant execute on function public.save_flat_fee_contract(bigint, uuid, date, date, int, int, int, boolean, text, boolean, int, date, text) to authenticated;
