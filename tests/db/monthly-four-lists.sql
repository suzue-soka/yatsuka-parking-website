-- Checks for 20261221000100_monthly_four_lists.sql. Runs in a transaction and rolls back.
begin;
do $$
declare v_t bigint; v_s bigint; v_r bigint; v_car bigint; v_car2 bigint; v_pd bigint; v_count int; v_ok boolean;
begin
  insert into public.parking_occupancy (id) values (1) on conflict (id) do nothing;
  insert into public.fleet_accounts (kind, name, contact_name, contact_kana, max_active, start_date, cancel_date)
  values ('times', 'Times', '担当 太郎', 'タントウ タロウ', 2, '2027-02-01', '2028-01-31') returning id into v_t;
  insert into public.fleet_accounts (kind, name, contact_name, contact_kana, max_active)
  values ('sze', '株式会社鈴江', '鈴江 花子', 'スズエ ハナコ', 1) returning id into v_s;
  -- The number of cars comes from the approval (20261222000100_fleet_contract_swap.sql).
  insert into public.fleet_approvals (fleet_account_id, approved_on, starts_on, cars) values (v_t, '2026-09-01', '2026-09-01', 2);

  -- Times new car: active, pass 1001, T1001; not counted in the panel's monthly contracts.
  select monthly_contracts into v_count from public.parking_occupancy where id = 1;
  insert into public.monthly_requests (source, fleet_account_id, plate_office, plate_class, plate_kana, plate_number, vehicle)
  values ('times', v_t, '足立', '500', 'わ', '16', 'Car A') returning id into v_r;
  v_car := public.monthly_request_apply(v_r, null);
  assert (select pass_no = 1001 and contract_code = 'T1001' and status = 'active' and monitor_pending and customer_name = '担当 太郎'
            from public.monthly_cars where id = v_car), 'times car';
  assert (select state = 'done' and car_id = v_car from public.monthly_requests where id = v_r), 'request done';
  assert (select monthly_contracts = v_count from public.parking_occupancy where id = 1), 'panel unchanged';

  -- Change car: same row, same pass number, new plate.
  insert into public.monthly_requests (source, kind, car_id, fleet_account_id, plate_office, plate_class, plate_kana, plate_number)
  values ('times', 'change', v_car, v_t, '足立', '500', 'わ', '17') returning id into v_r;
  v_car2 := public.monthly_request_apply(v_r, null);
  assert v_car2 = v_car, 'change keeps the row';
  assert (select pass_no = 1001 and plate_number = '17' from public.monthly_cars where id = v_car), 'plate changed';

  -- Second Times car 1002, third refused (max 2).
  insert into public.monthly_requests (source, fleet_account_id, plate_office, plate_class, plate_kana, plate_number)
  values ('times', v_t, '足立', '500', 'わ', '18') returning id into v_r;
  v_car2 := public.monthly_request_apply(v_r, null);
  assert (select pass_no from public.monthly_cars where id = v_car2) = 1002, 'pass 1002';
  insert into public.monthly_requests (source, fleet_account_id, plate_office, plate_class, plate_kana, plate_number)
  values ('times', v_t, '足立', '500', 'わ', '19') returning id into v_r;
  v_ok := false;
  begin perform public.monthly_request_apply(v_r, null); exception when others then v_ok := sqlerrm like '%no free car%'; end;
  assert v_ok, 'max active enforced';

  -- 鈴江 own car = 1000 / S1000.
  insert into public.monthly_requests (source, fleet_account_id, plate_office, plate_class, plate_kana, plate_number)
  values ('sze', v_s, '足立', '300', 'あ', '1') returning id into v_r;
  v_car2 := public.monthly_request_apply(v_r, null);
  assert (select pass_no = 1000 and contract_code = 'S1000' from public.monthly_cars where id = v_car2), 'own car';

  -- Park Direct: approval only queues; new PD contract gets the next pass number from 1101.
  insert into public.monthly_requests (source, external_ref, customer_name) values ('parkdirect', 'PD X1', 'Y') returning id into v_r;
  assert public.monthly_request_apply(v_r, null) is null, 'pd returns null';
  assert (select state = 'queued' from public.monthly_requests where id = v_r), 'pd queued';
  insert into public.monthly_cars (source, status, customer_name, external_ref) values ('parkdirect', 'active', 'Y', 'PD X1') returning id into v_pd;
  assert (select pass_no >= 1101 from public.monthly_cars where id = v_pd), 'pd pass no';

  -- Approving twice is refused.
  v_ok := false;
  begin perform public.monthly_request_apply(v_r, null); exception when others then v_ok := sqlerrm like '%already decided%'; end;
  assert v_ok, 'no double approval';

  -- Roles: a fleet profile needs its account.
  insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000f1');
  v_ok := false;
  begin
    insert into public.profiles (id, role) values ('00000000-0000-0000-0000-0000000000f1', 'fleet');
  exception when check_violation then v_ok := true; end;
  assert v_ok, 'fleet profile needs an account';
  assert public.link_fleet_account('00000000-0000-0000-0000-0000000000f1', v_t, null) = 'ok', 'link fleet';

  raise notice 'monthly-four-lists: all checks passed';
end;
$$;
rollback;
