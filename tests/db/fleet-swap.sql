-- Checks for 20261222000100_fleet_contract_swap.sql. Runs in a transaction and rolls back.
begin;
do $$
declare v_t bigint; v_v bigint[]; v_c bigint[]; v_today date := (now() at time zone 'Asia/Tokyo')::date; v_ok boolean; e text;
begin
  insert into public.parking_occupancy (id) values (1) on conflict (id) do nothing;
  insert into public.fleet_accounts (kind, name, contact_name, contact_kana) values ('times', 'T', '担当', 'タントウ') returning id into v_t;
  with x as (insert into public.fleet_vehicles (fleet_account_id, vehicle, model_code, plate_office, plate_class, plate_kana, plate_number)
    select v_t, 'トヨタ', '5BA-XX10', '大宮', '500', 'わ', n::text from generate_series(1, 4) n returning id) select array_agg(id order by id) into v_v from x;

  -- No approval yet: no car may enter. An approval that has not started does not count.
  assert private.fleet_limit(v_t, v_today) = 0, 'limit 0';
  insert into public.fleet_approvals (fleet_account_id, approved_on, starts_on, cars) values (v_t, v_today, v_today + 10, 3);
  assert private.fleet_limit(v_t, v_today) = 0 and private.fleet_limit(v_t, v_today + 10) = 3, 'limit from first day';
  insert into public.fleet_approvals (fleet_account_id, approved_on, starts_on, cars) values (v_t, v_today, v_today - 30, 2);

  -- Free places: two cars in at once, passes 1001 and 1002, no approval step.
  assert public.fleet_swap(v_t, '{}', 2, v_v[1:2], null) = 2, 'two in';
  select array_agg(id order by pass_no) into v_c from public.monthly_cars where fleet_account_id = v_t and status = 'active';
  assert (select array_agg(pass_no order by pass_no) from public.monthly_cars where id = any (v_c)) = '{1001,1002}', 'passes';
  assert (select count(*) from public.monthly_requests where fleet_account_id = v_t and state = 'done' and decided_by is null) = 2, 'history';
  assert (select vehicle from public.monthly_cars where id = v_c[1]) = 'トヨタ 5BA-XX10', 'make and type';

  -- Two out, two in: same rows, same passes.
  perform public.fleet_swap(v_t, v_c, 0, v_v[3:4], null);
  assert (select array_agg(vehicle_id order by pass_no) from public.monthly_cars where id = any (v_c)) = v_v[3:4], 'swapped';

  -- Refused, and nothing changes: different numbers, over the contract, a car in use, the same car twice, another account.
  foreach e in array array['mismatch', 'over', 'inuse', 'twice', 'other'] loop
    v_ok := false;
    begin
      case e
        when 'mismatch' then perform public.fleet_swap(v_t, v_c, 0, v_v[1:1], null);
        when 'over' then perform public.fleet_swap(v_t, v_c[1:1], 1, v_v[1:2], null);
        when 'inuse' then perform public.fleet_swap(v_t, v_c[1:1], 0, v_v[4:4], null);
        when 'twice' then perform public.fleet_swap(v_t, v_c, 0, array[v_v[1], v_v[1]], null);
        when 'other' then perform public.fleet_swap(v_t + 1000, v_c[1:1], 0, v_v[1:1], null);
      end case;
    exception when raise_exception then v_ok := true; end;
    assert v_ok, e || ' refused';
  end loop;
  assert (select array_agg(vehicle_id order by pass_no) from public.monthly_cars where id = any (v_c)) = v_v[3:4], 'all or none';

  -- Fewer cars later: the account picks one; it stays until that day.
  update public.fleet_approvals set cars = 1 where fleet_account_id = v_t and starts_on = v_today + 10;
  v_ok := false;
  begin perform public.fleet_set_leaving(v_t, v_today + 10, v_c, null); exception when raise_exception then v_ok := true; end;
  assert v_ok, 'exactly one leaves';
  perform public.fleet_set_leaving(v_t, v_today + 10, v_c[2:2], null);
  assert (select status = 'active' and leave_on = v_today + 10 from public.monthly_cars where id = v_c[2]), 'still active';
  update public.fleet_approvals set starts_on = v_today where fleet_account_id = v_t and cars = 1;
  perform public.fleet_set_leaving(v_t, v_today, v_c[2:2], null);
  assert (select status = 'cancelled' and cancel_date = v_today - 1 from public.monthly_cars where id = v_c[2]), 'ended';

  -- The same plate cannot be registered twice.
  v_ok := false;
  begin
    insert into public.fleet_vehicles (fleet_account_id, plate_office, plate_class, plate_kana, plate_number) values (v_t, '大宮', '500', 'わ', '0001');
  exception when unique_violation then v_ok := true; end;
  assert v_ok, 'plate once';
  raise notice 'fleet-swap: all checks passed';
end;
$$;
rollback;
