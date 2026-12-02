-- Full-sign (満車) count management (owner, 2026-12-01).
--   hourly capacity    = 300 − 3 (Times Car Share 2, 鈴江's own car 1) − active monthly contracts
--   hourly spaces left = hourly capacity − hourly cars inside;  満車 when that is ≤ 0
-- One row: the number of active monthly contracts (typed by the admin) and the cars inside now.
-- The counts are typed by hand (source 'manual') until Amano's data can be read; the import then
-- calls record_parking_counts() with the server key (source 'amano'). The calculation is in
-- lib/occupancy.js.

create table if not exists public.parking_occupancy (
  id int primary key default 1 check (id = 1),
  monthly_contracts int check (monthly_contracts >= 0),
  hourly_inside int check (hourly_inside >= 0),
  monthly_inside int check (monthly_inside >= 0),
  counts_at timestamptz,
  counts_source text not null default 'manual' check (counts_source in ('manual', 'amano')),
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.parking_occupancy (id) values (1) on conflict do nothing;
alter table public.parking_occupancy enable row level security;
drop policy if exists parking_occupancy_admin on public.parking_occupancy;
create policy parking_occupancy_admin on public.parking_occupancy for select to authenticated using ((select private.is_admin()));
revoke all on public.parking_occupancy from anon;
revoke insert, update, delete on public.parking_occupancy from authenticated;

-- Admin form: contracts and the two counts (null = not entered).
create or replace function public.set_parking_occupancy(p_contracts int, p_hourly int, p_monthly int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.parking_occupancy
     set monthly_contracts = p_contracts,
         counts_at = case when p_hourly is null and p_monthly is null then null
                          when hourly_inside is not distinct from p_hourly and monthly_inside is not distinct from p_monthly
                               and counts_source = 'manual' then counts_at
                          else now() end,
         hourly_inside = p_hourly, monthly_inside = p_monthly,
         counts_source = 'manual', updated_at = now(), updated_by = auth.uid()
   where id = 1;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_parking_occupancy', 'parking_occupancy', '1',
          jsonb_build_object('contracts', p_contracts, 'hourly', p_hourly, 'monthly', p_monthly));
end;
$$;

-- Hook for Amano's data: the import writes the cars inside at the time of the data.
create or replace function public.record_parking_counts(p_hourly int, p_monthly int, p_at timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.admin_or_service() then raise exception 'admin only'; end if;
  update public.parking_occupancy
     set hourly_inside = p_hourly, monthly_inside = p_monthly, counts_at = coalesce(p_at, now()),
         counts_source = 'amano', updated_at = now(), updated_by = auth.uid()
   where id = 1;
end;
$$;

revoke all on function public.set_parking_occupancy(int, int, int) from public, anon;
revoke all on function public.record_parking_counts(int, int, timestamptz) from public, anon;
grant execute on function public.set_parking_occupancy(int, int, int) to authenticated;
grant execute on function public.record_parking_counts(int, int, timestamptz) to authenticated, service_role;
