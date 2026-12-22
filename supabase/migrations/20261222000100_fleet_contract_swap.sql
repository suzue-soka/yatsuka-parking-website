-- Times car share page, second version (owner, 2026-12-22).
--   Contract card: every approval (date, first day, number of cars, signed PDF). The number of cars an account may
--     have comes from the latest approval already started, no longer from fleet_accounts.max_active (kept, unused).
--     鈴江's own car has no contract: always 1.
--   Two lists and one button: fleet_swap takes out the chosen active cars and puts in the same number of
--     registered ones, all or none. An approved car is not approved again; the size check is made when it is registered.
--   Car form with the fields of the 車検証: 車名 (vehicle) and 型式 (model_code). car_models keeps the sizes by
--     車名 + 型式, so the next car of the same type is filled in.
--   When a later approval has fewer cars, the account picks which car leaves (leave_on); the daily job ends it.
-- Safe to run twice. Nothing is deleted.

create table if not exists public.fleet_approvals (
  id bigint generated always as identity primary key,
  fleet_account_id bigint not null references public.fleet_accounts (id) on delete cascade,
  approved_on date not null,
  starts_on date not null,              -- the number of cars applies from this day
  cars int not null check (cars between 0 and 8),
  pdf_path text,                        -- signed contract, private bucket fleet-contracts
  created_at timestamptz not null default now(),
  created_by uuid
);
create unique index if not exists fleet_approvals_start on public.fleet_approvals (fleet_account_id, starts_on);
alter table public.fleet_approvals enable row level security;
drop policy if exists fleet_approvals_admin on public.fleet_approvals;
create policy fleet_approvals_admin on public.fleet_approvals for select to authenticated using ((select private.is_admin()));
revoke all on public.fleet_approvals from anon;
revoke insert, update, delete on public.fleet_approvals from authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fleet-contracts', 'fleet-contracts', false, 4194304, array['application/pdf'])
on conflict (id) do nothing;

create table if not exists public.car_models (
  make text not null,                   -- 車名
  model_code text not null,             -- 型式
  length_mm int not null,
  width_mm int not null,
  height_mm int not null,
  weight_kg int not null,
  updated_at timestamptz not null default now(),
  primary key (make, model_code)
);
alter table public.car_models enable row level security;
drop policy if exists car_models_admin on public.car_models;
create policy car_models_admin on public.car_models for select to authenticated using ((select private.is_admin()));
revoke all on public.car_models from anon;
revoke insert, update, delete on public.car_models from authenticated;

alter table public.fleet_vehicles add column if not exists model_code text;
comment on column public.fleet_vehicles.vehicle is '車名 as on the 車検証 (the maker)';
create unique index if not exists fleet_vehicles_plate
  on public.fleet_vehicles (fleet_account_id, plate_office, plate_class, plate_kana, (ltrim(plate_number, '0')));
alter table public.monthly_cars add column if not exists leave_on date;

-- Cars an account may have on a day.
create or replace function private.fleet_limit(p_account bigint, p_day date) returns int
language sql stable security definer set search_path = '' as $$
  select case when a.kind = 'sze' then 1 else coalesce(
    (select p.cars from public.fleet_approvals p
      where p.fleet_account_id = a.id and p.starts_on <= p_day order by p.starts_on desc limit 1), 0) end
    from public.fleet_accounts a where a.id = p_account;
$$;
revoke all on function private.fleet_limit(bigint, date) from public, anon, authenticated;

-- Copied from the database (pg_get_functiondef, 2026-12-22); only the limit check and leave_on = null are new.
create or replace function public.monthly_request_apply(p_id bigint, p_actor uuid) returns bigint
language plpgsql security definer set search_path = '' as $$
declare r public.monthly_requests; a public.fleet_accounts; v_car bigint; v_pass int; v_active int;
begin
  select * into r from public.monthly_requests where id = p_id for update;
  if not found then raise exception 'request not found'; end if;
  if r.state <> 'open' then raise exception 'request already decided'; end if;

  if r.source = 'parkdirect' then
    update public.monthly_requests set state = 'queued', decided_by = p_actor, decided_at = now(), updated_at = now() where id = p_id;
    insert into public.audit_log (actor, action, entity, entity_id, detail)
    values (p_actor, 'monthly_request_approve', 'monthly_request', p_id::text, jsonb_build_object('source', r.source, 'ref', r.external_ref));
    return null;
  end if;

  select * into a from public.fleet_accounts where id = r.fleet_account_id for update;
  if not found then raise exception 'account not found'; end if;

  if r.kind = 'change' then
    update public.monthly_cars
       set vehicle = r.vehicle, plate_office = r.plate_office, plate_class = r.plate_class, plate_kana = r.plate_kana,
           plate_number = r.plate_number, length_mm = r.length_mm, width_mm = r.width_mm, height_mm = r.height_mm,
           weight_kg = r.weight_kg, vehicle_id = r.vehicle_id, monitor_pending = true, car_changed_at = now(), leave_on = null,
           updated_at = now(), updated_by = p_actor
     where id = r.car_id and fleet_account_id = a.id and status = 'active'
    returning id into v_car;
    if v_car is null then raise exception 'car not found'; end if;
  else
    select count(*) into v_active from public.monthly_cars where fleet_account_id = a.id and status = 'active';
    if v_active >= private.fleet_limit(a.id, (now() at time zone 'Asia/Tokyo')::date) then raise exception 'no free car for this account'; end if;
    perform pg_advisory_xact_lock(hashtext('monthly_cars_pass_no'));
    if a.kind = 'sze' then
      v_pass := 1000;
      if exists (select 1 from public.monthly_cars where pass_no = 1000) then raise exception 'pass 1000 is in use'; end if;
    else
      select min(n) into v_pass from generate_series(1001, 1008) n
       where not exists (select 1 from public.monthly_cars m where m.pass_no = n);
      if v_pass is null then raise exception 'no free Times pass number'; end if;
    end if;
    insert into public.monthly_cars (source, status, fleet_account_id, vehicle_id, customer_name, customer_kana, vehicle,
                                     plate_office, plate_class, plate_kana, plate_number, length_mm, width_mm, height_mm,
                                     weight_kg, start_date, cancel_date, postal_code, address, phone, pass_no, contract_code,
                                     monitor_pending, car_changed_at, updated_by)
    values (r.source, 'active', a.id, r.vehicle_id, coalesce(a.contact_name, a.name), a.contact_kana, r.vehicle,
            r.plate_office, r.plate_class, r.plate_kana, r.plate_number, r.length_mm, r.width_mm, r.height_mm,
            r.weight_kg, a.start_date, a.cancel_date, a.postal_code, a.address, a.phone, v_pass,
            case when a.kind = 'sze' then 'S' else 'T' end || v_pass, true, now(), p_actor)
    returning id into v_car;
  end if;

  update public.monthly_requests set state = 'done', car_id = v_car, decided_by = p_actor, decided_at = now(), updated_at = now() where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (p_actor, 'monthly_request_approve', 'monthly_request', p_id::text,
          jsonb_build_object('source', r.source, 'kind', r.kind, 'car', v_car));
  return v_car;
end;
$$;
revoke all on function public.monthly_request_apply(bigint, uuid) from public, anon, authenticated;
grant execute on function public.monthly_request_apply(bigint, uuid) to service_role;

-- The one button. p_out: active monthly_cars ids that leave; p_free: free places taken; p_in: registered
-- fleet_vehicles ids that come in. Same number on both sides. Each car goes through monthly_requests (history).
create or replace function public.fleet_swap(p_account bigint, p_out bigint[], p_free int, p_in bigint[], p_actor uuid) returns int
language plpgsql security definer set search_path = '' as $$
declare a public.fleet_accounts; v public.fleet_vehicles; v_n int := cardinality(p_in); v_o int := cardinality(p_out); v_req bigint; i int;
begin
  select * into a from public.fleet_accounts where id = p_account for update;
  if not found then raise exception 'account not found'; end if;
  if v_n = 0 or p_free < 0 or v_n <> v_o + p_free
     or (select count(distinct x) from unnest(p_in) x) <> v_n or (select count(distinct x) from unnest(p_out) x) <> v_o then
    raise exception 'count mismatch';
  end if;
  if (select count(*) from public.monthly_cars where id = any (p_out) and fleet_account_id = p_account and status = 'active') <> v_o then
    raise exception 'car not found';
  end if;
  if exists (select 1 from public.monthly_cars where vehicle_id = any (p_in) and status = 'active') then
    raise exception 'car already in use';
  end if;
  for i in 1 .. v_n loop
    select * into v from public.fleet_vehicles where id = p_in[i] and fleet_account_id = p_account;
    if not found then raise exception 'car not found'; end if;
    insert into public.monthly_requests (source, kind, car_id, fleet_account_id, vehicle_id, vehicle, plate_office, plate_class,
                                         plate_kana, plate_number, length_mm, width_mm, height_mm, weight_kg, created_by)
    values (a.kind, case when i <= v_o then 'change' else 'new' end, p_out[i], p_account, v.id, concat_ws(' ', v.vehicle, v.model_code),
            v.plate_office, v.plate_class, v.plate_kana, v.plate_number, v.length_mm, v.width_mm, v.height_mm, v.weight_kg, p_actor)
    returning id into v_req;
    perform public.monthly_request_apply(v_req, null);
  end loop;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (p_actor, 'fleet_swap', 'fleet_account', p_account::text, jsonb_build_object('out', p_out, 'free', p_free, 'in', p_in));
  return v_n;
end;
$$;
revoke all on function public.fleet_swap(bigint, bigint[], int, bigint[], uuid) from public, anon, authenticated;
grant execute on function public.fleet_swap(bigint, bigint[], int, bigint[], uuid) to service_role;

-- Ends the cars whose last day has passed (daily job, and right after the choice when the day has already come).
create or replace function public.fleet_end_leaving() returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  with ended as (
    update public.monthly_cars
       set status = 'cancelled', cancel_date = leave_on - 1, monitor_pending = true, updated_at = now()
     where status = 'active' and fleet_account_id is not null and leave_on <= (now() at time zone 'Asia/Tokyo')::date
    returning id, fleet_account_id, leave_on)
  insert into public.audit_log (action, entity, entity_id, detail)
  select 'fleet_car_ended', 'monthly_car', id::text, jsonb_build_object('account', fleet_account_id, 'leave_on', leave_on) from ended;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;
revoke all on function public.fleet_end_leaving() from public, anon, authenticated;
grant execute on function public.fleet_end_leaving() to service_role;

-- The account picks which cars leave on p_day, the first day of an approval with fewer cars.
create or replace function public.fleet_set_leaving(p_account bigint, p_day date, p_cars bigint[], p_actor uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_active int; v_limit int;
begin
  perform 1 from public.fleet_accounts where id = p_account for update;
  if not exists (select 1 from public.fleet_approvals where fleet_account_id = p_account and starts_on = p_day) then
    raise exception 'approval not found';
  end if;
  v_limit := private.fleet_limit(p_account, p_day);
  select count(*) into v_active from public.monthly_cars where fleet_account_id = p_account and status = 'active';
  if (select count(*) from public.monthly_cars where id = any (p_cars) and fleet_account_id = p_account and status = 'active') <> greatest(v_active - v_limit, 0)
     or cardinality(p_cars) <> greatest(v_active - v_limit, 0) then
    raise exception 'count mismatch';
  end if;
  update public.monthly_cars set leave_on = case when id = any (p_cars) then p_day end
   where fleet_account_id = p_account and status = 'active';
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (p_actor, 'fleet_set_leaving', 'fleet_account', p_account::text, jsonb_build_object('day', p_day, 'cars', p_cars));
  perform public.fleet_end_leaving();
end;
$$;
revoke all on function public.fleet_set_leaving(bigint, date, bigint[], uuid) from public, anon, authenticated;
grant execute on function public.fleet_set_leaving(bigint, date, bigint[], uuid) to service_role;
