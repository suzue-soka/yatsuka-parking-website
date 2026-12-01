-- Full-sign count management: Times Car Share cars and 鈴江's own cars as separate numbers
-- (owner, 2026-12-01). Park Direct's agreement is for 128 cars at most; the Times cars are a
-- separate contract with 鈴江 and their number can change.
--   hourly capacity = 300 − monthly contracts (Park Direct) − Times Car Share cars − 鈴江's cars
-- The three-value set_parking_occupancy() of 20261201000100 stays; the website calls this one.

alter table public.parking_occupancy add column if not exists times_cars int not null default 2 check (times_cars >= 0);
alter table public.parking_occupancy add column if not exists own_cars int not null default 1 check (own_cars >= 0);

create or replace function public.set_parking_occupancy(p_contracts int, p_times int, p_own int, p_hourly int, p_monthly int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.parking_occupancy
     set monthly_contracts = p_contracts, times_cars = p_times, own_cars = p_own,
         counts_at = case when p_hourly is null and p_monthly is null then null
                          when hourly_inside is not distinct from p_hourly and monthly_inside is not distinct from p_monthly
                               and counts_source = 'manual' then counts_at
                          else now() end,
         hourly_inside = p_hourly, monthly_inside = p_monthly,
         counts_source = 'manual', updated_at = now(), updated_by = auth.uid()
   where id = 1;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_parking_occupancy', 'parking_occupancy', '1',
          jsonb_build_object('contracts', p_contracts, 'times', p_times, 'own', p_own, 'hourly', p_hourly, 'monthly', p_monthly));
end;
$$;

revoke all on function public.set_parking_occupancy(int, int, int, int, int) from public, anon;
grant execute on function public.set_parking_occupancy(int, int, int, int, int) to authenticated;
