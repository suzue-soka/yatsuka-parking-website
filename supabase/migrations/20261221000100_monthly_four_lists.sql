-- /admin/monthly as 4 lists (owner, 2026-12-21 JST; plan in thread "Rebuild the monthly page as 4 lists").
--   1 New applications: every new car or car change, from Park Direct, Times car share and 鈴江's own car,
--     passes here first. Only a row with no red flag can be approved.
--   2 Incomplete Park Direct data (flags; the フリガナ is the only field 鈴江 edits).
--   3 Cancellations, for information.
--   4 Active customers = the Control Monitor upload list: Park Direct + Times + 鈴江's own car.
-- No status 移行済み and no row buttons any more (鈴江 never cancels; Park Direct does).
-- Times car share and 鈴江's own car are "fleet accounts": the admin sets per contract how many active cars
-- the account may have; changing a car edits the existing row (pass no. and 契約管理番号 kept).
-- Pass numbers (owner, 2026-12-15): 1000 鈴江's own car, 1001-1008 Times, Park Direct from 1101 in order,
-- one per contract, never reused. 契約管理番号: Park Direct 契約番号, T<pass no.>, S<pass no.>.
-- Safe to run twice. Nothing is deleted.

-- Fleet accounts ------------------------------------------------------------------------------------------
create table if not exists public.fleet_accounts (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('times', 'sze')),
  name text not null,                   -- company name
  contact_name text,                    -- 契約者名 in the Control Monitor list
  contact_kana text,                    -- its katakana reading
  postal_code text,
  address text,
  phone text,
  max_active int not null default 1 check (max_active between 0 and 8),
  start_date date,                      -- 利用開始日 for every car of the account
  cancel_date date,                     -- 解約日 (owner 2026-12-21: 1-month term renewed automatically until this date is entered)
  email text,                           -- login (Times only)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create unique index if not exists fleet_accounts_one_sze on public.fleet_accounts (kind) where kind = 'sze';
alter table public.fleet_accounts enable row level security;
drop policy if exists fleet_accounts_admin on public.fleet_accounts;
create policy fleet_accounts_admin on public.fleet_accounts for select to authenticated using ((select private.is_admin()));
revoke all on public.fleet_accounts from anon;
revoke insert, update, delete on public.fleet_accounts from authenticated;

-- "My vehicles": every car an account has registered, reused without typing it again (owner, 2026-12-21).
create table if not exists public.fleet_vehicles (
  id bigint generated always as identity primary key,
  fleet_account_id bigint not null references public.fleet_accounts (id) on delete cascade,
  vehicle text,                          -- maker and model
  plate_office text not null,
  plate_class text not null,
  plate_kana text not null,
  plate_number text not null,
  length_mm int check (length_mm between 1000 and 20000),
  width_mm int check (width_mm between 500 and 5000),
  height_mm int check (height_mm between 500 and 5000),
  weight_kg int check (weight_kg between 100 and 20000),
  created_at timestamptz not null default now()
);
create index if not exists fleet_vehicles_account_idx on public.fleet_vehicles (fleet_account_id);
alter table public.fleet_vehicles enable row level security;
drop policy if exists fleet_vehicles_admin on public.fleet_vehicles;
create policy fleet_vehicles_admin on public.fleet_vehicles for select to authenticated using ((select private.is_admin()));
revoke all on public.fleet_vehicles from anon;
revoke insert, update, delete on public.fleet_vehicles from authenticated;

-- Fleet logins use the same login page as shops; the account type sends them to /fleet.
alter table public.profiles add column if not exists fleet_account_id bigint references public.fleet_accounts (id);
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('partner', 'admin', 'fleet'));
alter table public.profiles drop constraint if exists profiles_check;
alter table public.profiles add constraint profiles_check
  check (role = 'admin' or (role = 'partner' and partner_id is not null) or (role = 'fleet' and fleet_account_id is not null));

-- Monthly cars ---------------------------------------------------------------------------------------------
alter table public.monthly_cars drop constraint if exists monthly_cars_source_check;
alter table public.monthly_cars add constraint monthly_cars_source_check check (source in ('parkdirect', 'suzue', 'times', 'sze'));
-- 'moved' is gone: a 鈴江 car that moved to Park Direct is deleted (20261220000100_monthly_moves_kana.sql).
alter table public.monthly_cars drop constraint if exists monthly_cars_status_check;
alter table public.monthly_cars add constraint monthly_cars_status_check check (status in ('active', 'cancelled'));
alter table public.monthly_cars add column if not exists fleet_account_id bigint references public.fleet_accounts (id);
alter table public.monthly_cars add column if not exists vehicle_id bigint references public.fleet_vehicles (id) on delete set null;
alter table public.monthly_cars add column if not exists pass_no int;
alter table public.monthly_cars add column if not exists contract_code text;
alter table public.monthly_cars add column if not exists length_mm int;
alter table public.monthly_cars add column if not exists width_mm int;
alter table public.monthly_cars add column if not exists height_mm int;
alter table public.monthly_cars add column if not exists weight_kg int;
alter table public.monthly_cars add column if not exists monitor_pending boolean not null default false;
alter table public.monthly_cars add column if not exists car_changed_at timestamptz;
create unique index if not exists monthly_cars_pass_no on public.monthly_cars (pass_no) where pass_no is not null;

-- Park Direct pass numbers from 1101 in order (start date, then row), one per contract, never reused.
update public.monthly_cars m
   set pass_no = 1100 + n.rn
  from (select id, row_number() over (order by start_date nulls last, id) rn
          from public.monthly_cars where source = 'parkdirect' and status = 'active') n
 where m.id = n.id
   and not exists (select 1 from public.monthly_cars x where x.source = 'parkdirect' and x.pass_no is not null);

create or replace function private.monthly_car_pass_no() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.source = 'parkdirect' and new.status = 'active' and new.pass_no is null then
    perform pg_advisory_xact_lock(hashtext('monthly_cars_pass_no'));
    select greatest(1100, coalesce(max(pass_no), 1100)) + 1 into new.pass_no
      from public.monthly_cars where source = 'parkdirect';
  end if;
  return new;
end;
$$;
revoke all on function private.monthly_car_pass_no() from public, anon, authenticated;
drop trigger if exists monthly_car_pass_no on public.monthly_cars;
create trigger monthly_car_pass_no before insert or update on public.monthly_cars
  for each row execute function private.monthly_car_pass_no();

-- The full-sign panel's monthly contracts count Park Direct and 鈴江 customers only: Times and 鈴江's own car
-- have their own fields in the panel (parking_occupancy.times_cars, own_cars). Copied from the database
-- (pg_get_functiondef, 2026-12-21); only the source filter is new.
create or replace function private.monthly_cars_count_to_panel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_before int;
begin
  select count(*) into v_count from public.monthly_cars where status = 'active' and source in ('parkdirect', 'suzue');
  select monthly_contracts into v_before from public.parking_occupancy where id = 1;
  if v_before is distinct from v_count then
    update public.parking_occupancy
       set monthly_contracts = v_count, updated_at = now(), updated_by = auth.uid()
     where id = 1;
    insert into public.audit_log (actor, action, entity, entity_id, detail)
    values (auth.uid(), 'monthly_cars_count_to_panel', 'parking_occupancy', '1',
            jsonb_build_object('before', v_before, 'contracts', v_count));
  end if;
  return null;
end;
$$;

create or replace function public.apply_monthly_cars_count() returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_before int;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select count(*) into v_count from public.monthly_cars where status = 'active' and source in ('parkdirect', 'suzue');
  select monthly_contracts into v_before from public.parking_occupancy where id = 1;
  update public.parking_occupancy
     set monthly_contracts = v_count, updated_at = now(), updated_by = auth.uid()
   where id = 1;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'apply_monthly_cars_count', 'parking_occupancy', '1',
          jsonb_build_object('before', v_before, 'contracts', v_count));
  return v_count;
end;
$$;

-- The row buttons are gone (owner, 2026-12-21: 鈴江 never cancels a contract; Park Direct does).
drop function if exists public.set_monthly_car_status(bigint, text);

-- New applications (list 1) ---------------------------------------------------------------------------------
create table if not exists public.monthly_requests (
  id bigint generated always as identity primary key,
  source text not null check (source in ('parkdirect', 'times', 'sze')),
  kind text not null default 'new' check (kind in ('new', 'change')),
  car_id bigint references public.monthly_cars (id),          -- change: the row whose car is replaced
  fleet_account_id bigint references public.fleet_accounts (id),
  vehicle_id bigint references public.fleet_vehicles (id) on delete set null,
  external_ref text,                    -- 'PD <申込番号>'
  pd_status text,                       -- Park Direct's application status, as its page writes it
  pd_fit text,                          -- Park Direct's own size result (収容可能 …)
  customer_name text,
  customer_kana text,
  space_no text,
  vehicle text,
  plate_office text,
  plate_class text,
  plate_kana text,
  plate_number text,
  length_mm int,
  width_mm int,
  height_mm int,
  weight_kg int,
  postal_code text,
  address text,
  phone text,
  state text not null default 'open' check (state in ('open', 'queued', 'sent', 'done', 'withdrawn')),
  decided_by uuid,                      -- null = approved automatically
  decided_at timestamptz,
  sent_at timestamptz,                  -- Park Direct: 審査通過 message sent by the office PC
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now()
);
create unique index if not exists monthly_requests_ref on public.monthly_requests (external_ref) where external_ref is not null;
create index if not exists monthly_requests_state_idx on public.monthly_requests (state);
alter table public.monthly_requests enable row level security;
drop policy if exists monthly_requests_admin on public.monthly_requests;
create policy monthly_requests_admin on public.monthly_requests for select to authenticated using ((select private.is_admin()));
revoke all on public.monthly_requests from anon;
revoke insert, update, delete on public.monthly_requests from authenticated;

-- Approval switch: Manual (default) or Automatic; who switched it and when is kept (owner, 2026-12-21).
create table if not exists public.monthly_settings (
  id int primary key default 1 check (id = 1),
  approval_mode text not null default 'manual' check (approval_mode in ('manual', 'auto')),
  mode_changed_at timestamptz,
  mode_changed_by uuid
);
insert into public.monthly_settings (id) values (1) on conflict (id) do nothing;
alter table public.monthly_settings enable row level security;
drop policy if exists monthly_settings_admin on public.monthly_settings;
create policy monthly_settings_admin on public.monthly_settings for select to authenticated using ((select private.is_admin()));
revoke all on public.monthly_settings from anon;
revoke insert, update, delete on public.monthly_settings from authenticated;

create or replace function public.set_monthly_approval_mode(p_mode text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before text;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_mode not in ('manual', 'auto') then raise exception 'unknown mode'; end if;
  select approval_mode into v_before from public.monthly_settings where id = 1 for update;
  update public.monthly_settings set approval_mode = p_mode, mode_changed_at = now(), mode_changed_by = auth.uid() where id = 1;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_monthly_approval_mode', 'monthly_settings', '1', jsonb_build_object('before', v_before, 'mode', p_mode));
end;
$$;
revoke all on function public.set_monthly_approval_mode(text) from public, anon;
grant execute on function public.set_monthly_approval_mode(text) to authenticated;

-- Approve one request whose red flags the site has checked (lib/monthly-requests.js). Server only.
--   Park Direct: queued for the office PC, which sends the 審査通過 message; the contract arrives later
--   through the customer list and closes the request.
--   Times / 鈴江: a new car becomes an active row (next free pass no.); a change edits the existing row.
-- Returns the monthly_cars id (Times / 鈴江) or null (Park Direct).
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
           weight_kg = r.weight_kg, vehicle_id = r.vehicle_id, monitor_pending = true, car_changed_at = now(),
           updated_at = now(), updated_by = p_actor
     where id = r.car_id and fleet_account_id = a.id and status = 'active'
    returning id into v_car;
    if v_car is null then raise exception 'car not found'; end if;
  else
    select count(*) into v_active from public.monthly_cars where fleet_account_id = a.id and status = 'active';
    if v_active >= a.max_active then raise exception 'no free car for this account'; end if;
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

-- Fleet login: same rules as a shop login (refused for an admin or a shop account).
create or replace function public.link_fleet_account(p_user uuid, p_fleet bigint, p_actor uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_role text; v_fleet bigint;
begin
  select role, fleet_account_id into v_role, v_fleet from public.profiles where id = p_user for update;
  if v_role = 'admin' then return 'admin'; end if;
  if v_role = 'partner' then return 'other'; end if;
  if v_fleet is not null and v_fleet <> p_fleet then return 'other'; end if;
  insert into public.profiles (id, role, fleet_account_id)
  values (p_user, 'fleet', p_fleet)
  on conflict (id) do update set fleet_account_id = excluded.fleet_account_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (p_actor, 'link_fleet_account', 'fleet_account', p_fleet::text, jsonb_build_object('user', p_user));
  return 'ok';
end;
$$;
revoke all on function public.link_fleet_account(uuid, bigint, uuid) from public, anon, authenticated;
grant execute on function public.link_fleet_account(uuid, bigint, uuid) to service_role;
