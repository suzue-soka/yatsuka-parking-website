-- Loaner validation machines (owner, 2026-12-02): what is used with a loaner goes on the invoice of the
-- store that has it, from the lending day to the collection day, both included (payment date, Japan time).
-- Runs against a scratch database with all migrations applied (see tests/db/README.md). Rolls back.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000ad01', 'admin@example.com');
insert into public.profiles (id, role) values ('00000000-0000-0000-0000-00000000ad01', 'admin');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000ad01', true),
       set_config('request.jwt.claims', '{"aal":"aal2"}', true);

insert into public.partners (id, name, partner_code, status)
values ('00000000-0000-0000-0000-0000000000a1', 'テスト店A', 'P9001', 'active'),
       ('00000000-0000-0000-0000-0000000000b2', 'テスト店B', 'P9002', 'active');
insert into public.store_numbers (store_no, partner_id, discount_code, valid_from)
values (901, '00000000-0000-0000-0000-0000000000a1', '1h', '2026-01-01');
insert into public.import_runs (id, status) overriding system value values (9001, 'ok');

-- The register: loaner 店No.900 (400/800円). A store's own ID cannot be registered as a loaner.
select public.save_loaner_machine(900, 'テスト機種', 'SN-0001', 400, 800, '試験');
do $$ begin
  begin
    perform public.save_loaner_machine(901, null, null, null, null, null);
    assert false, 'a store''s own ID was accepted as a loaner';
  exception when raise_exception then null; end;
  begin
    insert into public.store_numbers (store_no, partner_id, discount_code, valid_from)
    values (900, '00000000-0000-0000-0000-0000000000b2', '1h', '2026-01-01');
    assert false, 'a loaner ID was accepted as a store''s own ID';
  exception when raise_exception then null; end;
end $$;

-- A has the loaner 3/10 to 3/20 (collected on the 20th); B from 3/21, not collected yet.
select public.save_machine_loan(null, 900, '00000000-0000-0000-0000-0000000000a1', '2026-03-10', '2026-03-20', null);
select public.save_machine_loan(null, 900, '00000000-0000-0000-0000-0000000000b2', '2026-03-21', null, null);
-- A second loaner at A for two days: still one invoice line for all loaner use.
select public.save_loaner_machine(899, null, null, 1200, 2400, null);
select public.save_machine_loan(null, 899, '00000000-0000-0000-0000-0000000000a1', '2026-03-25', '2026-03-26', null);
do $$ begin
  begin
    perform public.save_machine_loan(null, 900, '00000000-0000-0000-0000-0000000000b2', '2026-03-20', '2026-03-20', null);
    assert false, 'two stores had the loaner on the same day';
  exception when exclusion_violation then null; end;
end $$;

insert into public.validations (store_no, ticket_type, paid_at, entered_at, quantity, discount_yen, occurrence, import_run_id)
values (900, 'QR', '2026-03-09 23:59+09', '2026-03-09 22:00+09', 1, 400, 1, 9001),  -- before any loan: unbilled
       (900, 'QR', '2026-03-10 00:00+09', '2026-03-09 23:00+09', 1, 400, 1, 9001),  -- A, first day
       (900, 'QR', '2026-03-20 23:59+09', '2026-03-20 20:00+09', 1, 800, 1, 9001),  -- A, collection day
       (900, 'QR', '2026-03-21 00:01+09', '2026-03-20 23:00+09', 1, 350, 1, 9001),  -- B, first day
       (900, 'QR', '2026-03-31 23:50+09', '2026-03-31 20:00+09', 1, 800, 1, 9001),  -- B
       (900, 'QR', '2026-04-01 00:10+09', '2026-03-31 23:00+09', 1, 400, 1, 9001),  -- B, April
       (899, 'QR', '2026-03-25 12:00+09', '2026-03-25 10:00+09', 1, 400, 1, 9001),  -- A, second loaner
       (901, 'QR', '2026-03-15 10:00+09', '2026-03-15 09:00+09', 1, 300, 1, 9001);  -- A's own machine

do $$
declare c record; n int; i record; l record; k int;
begin
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000a1', '2026-03-01');
  assert c.validation_count = 4 and c.total_yen = 1900, format('A %s / %s (400+800+400+300)', c.validation_count, c.total_yen);
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000b2', '2026-03-01');
  assert c.validation_count = 2 and c.total_yen = 1150, format('B %s / %s (350+800)', c.validation_count, c.total_yen);
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000b2', '2026-04-01');
  assert c.total_yen = 400, format('B April %s', c.total_yen);

  assert (select unknown_stores from public.billing_checks('2026-03-01')) = '{900}', 'loaner row outside any loan is listed';

  n := public.create_monthly_drafts('2026-03-01', '2026-04-03', '2026-04-24', 9001);
  assert n = 2, format('drafts %s (A and B; B has only the loaner)', n);

  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000a1' and period_month = '2026-03-01';
  assert i.total_yen = 1900, format('A invoice %s', i.total_yen);
  select count(*) into k from public.invoice_lines where invoice_id = i.id;
  assert k = 2, format('A lines %s', k);
  select * into l from public.invoice_lines where invoice_id = i.id and discount_code is null;
  assert l.description = '駐車場利用料金（代替機・割引実額）' and l.quantity = 3 and l.amount_yen = 1600 and l.unit_yen is null,
    format('A loaner line %s %s %s', l.description, l.quantity, l.amount_yen);

  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000b2' and period_month = '2026-03-01';
  assert i.total_yen = 1150, format('B invoice %s', i.total_yen);

  -- Collected later than entered: moving the collection day to 3/9 is refused (it would end before it starts).
  begin
    perform public.save_machine_loan((select id from public.machine_loans where partner_id = '00000000-0000-0000-0000-0000000000a1' and store_no = 900),
                                     900, '00000000-0000-0000-0000-0000000000a1', '2026-03-10', '2026-03-09', null);
    assert false, 'collection before lending accepted';
  exception when check_violation then null; end;

  -- A loaner with loans on record cannot be removed.
  begin
    perform public.remove_loaner_machine(900);
    assert false, 'loaner with loans removed';
  exception when raise_exception then null; end;
  raise notice 'loaner machines: all checks passed';
end $$;

-- The store sees its loaner rows (label 代替機, no validation value).
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000c1', 'a@example.com');
insert into public.profiles (id, role, partner_id) values ('00000000-0000-0000-0000-0000000000c1', 'partner', '00000000-0000-0000-0000-0000000000a1');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', true);
do $$ begin
  assert (select count(*) from public.my_validations('2026-03-01', '2026-04-01') where discount_label = '代替機' and unit_yen is null) = 3,
    'A sees its 3 loaner rows';
  raise notice 'loaner machines (store view): all checks passed';
end $$;
rollback;
