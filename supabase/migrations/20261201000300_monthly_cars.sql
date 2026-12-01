-- Monthly contract cars (owner, 2026-12-01).
-- One row per car. Two sources: Park Direct's contracts and 鈴江's own monthly customers (the Excel
-- list 2026MonthlySuzToPD), who are being moved to Park Direct. A 鈴江 car is marked 'moved' when it
-- has become a Park Direct contract, or 'cancelled'; so no car is counted twice.
--   active monthly contracts = active Park Direct cars + active 鈴江 cars
-- That number goes to the full-sign panel (parking_occupancy.monthly_contracts) with
-- apply_monthly_cars_count(). Safe to run twice.

create table if not exists public.monthly_cars (
  id bigint generated always as identity primary key,
  source text not null check (source in ('parkdirect', 'suzue')),
  status text not null default 'active' check (status in ('active', 'moved', 'cancelled')),
  customer_name text not null,
  customer_kana text,
  space_no text,            -- Park Direct 区画 (61, 62, …)
  external_ref text,        -- Park Direct 区画 number K000…, or the row of the Excel list
  vehicle text,             -- maker, model, colour as written in the source
  plate_office text,        -- 陸運支局 (足立)
  plate_class text,         -- 分類番号 (331, 33C)
  plate_kana text,          -- かな文字 (ら)
  plate_number text,        -- 車両番号 as written in the source (1507, 163, 0020)
  start_date date,
  end_date date,
  cancel_date date,         -- Park Direct 解約予定日
  postal_code text,
  address text,
  phone text,
  note text,
  status_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create index if not exists monthly_cars_status_idx on public.monthly_cars (status, source);

alter table public.monthly_cars enable row level security;
drop policy if exists monthly_cars_admin on public.monthly_cars;
create policy monthly_cars_admin on public.monthly_cars for select to authenticated using ((select private.is_admin()));
revoke all on public.monthly_cars from anon;
revoke insert, update, delete on public.monthly_cars from authenticated;

-- Admin: mark a car active, moved (鈴江 cars only) or cancelled.
create or replace function public.set_monthly_car_status(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_source text; v_before text;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('active', 'moved', 'cancelled') then raise exception 'unknown status'; end if;
  select source, status into v_source, v_before from public.monthly_cars where id = p_id for update;
  if not found then raise exception 'car not found'; end if;
  if p_status = 'moved' and v_source <> 'suzue' then raise exception 'only a 鈴江 car can be marked moved'; end if;
  update public.monthly_cars
     set status = p_status, status_changed_at = now(), updated_at = now(), updated_by = auth.uid()
   where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_monthly_car_status', 'monthly_car', p_id::text,
          jsonb_build_object('before', v_before, 'status', p_status));
end;
$$;

-- Admin: put the number of active cars into the full-sign panel. Only that number changes.
create or replace function public.apply_monthly_cars_count() returns int
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_before int;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select count(*) into v_count from public.monthly_cars where status = 'active';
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

revoke all on function public.set_monthly_car_status(bigint, text) from public, anon;
revoke all on function public.apply_monthly_cars_count() from public, anon;
grant execute on function public.set_monthly_car_status(bigint, text) to authenticated;
grant execute on function public.apply_monthly_cars_count() to authenticated;
