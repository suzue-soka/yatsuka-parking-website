-- Rule B monthly invoices (owner, 2026-11-29): billed = Σ ParkingWeb 割引額, no count × value, no volume discount.
-- Runs against a scratch database with all migrations applied (see tests/db/README.md). Rolls back.
\set ON_ERROR_STOP on
begin;
select set_config('request.jwt.claim.role', 'service_role', true);

insert into public.partners (id, name, partner_code, status)
values ('00000000-0000-0000-0000-0000000000a1', 'テスト店A', 'P9001', 'active'),
       ('00000000-0000-0000-0000-0000000000b2', 'テスト店B', 'P9002', 'active');
insert into public.store_numbers (store_no, partner_id, discount_code, valid_from)
values (901, '00000000-0000-0000-0000-0000000000a1', '1h', '2026-01-01'),
       (902, '00000000-0000-0000-0000-0000000000a1', '3h', '2026-01-01'),
       (903, '00000000-0000-0000-0000-0000000000b2', '1h', '2026-01-01');
insert into public.import_runs (id, status) overriding system value values (9001, 'ok');

-- A, 店No.901 (300円): 300 + 200 (fee below the value) + 0 (inside the free minutes) + 300 excluded.
-- A, 店No.902 (900円): 900 + 650.  B: nothing in March.  One row in April (other month).
insert into public.validations (store_no, ticket_type, paid_at, entered_at, quantity, discount_yen, occurrence, import_run_id, excluded)
values (901, 'QR', '2026-03-02 10:00+09', '2026-03-02 09:00+09', 1, 300, 1, 9001, false),
       (901, 'QR', '2026-03-03 10:00+09', '2026-03-03 09:30+09', 1, 200, 1, 9001, false),
       (901, 'QR', '2026-03-04 10:00+09', '2026-03-04 09:55+09', 1,   0, 1, 9001, false),
       (901, 'QR', '2026-03-05 10:00+09', '2026-03-05 09:00+09', 1, 300, 1, 9001, true),
       (902, 'QR', '2026-03-31 23:50+09', '2026-03-31 20:00+09', 1, 900, 1, 9001, false),
       (902, 'QR', '2026-03-10 12:00+09', '2026-03-10 10:00+09', 1, 650, 1, 9001, false),
       (903, 'QR', '2026-04-01 00:10+09', '2026-03-31 23:00+09', 1, 300, 1, 9001, false);

do $$
declare c record; n int; i record; l record; k int;
begin
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000a1', '2026-03-01');
  assert c.validation_count = 5, format('count %s', c.validation_count);
  assert c.total_yen = 2050, format('total %s (300+200+0+900+650)', c.total_yen);
  assert c.gross_yen = 2050 and c.volume_rate = 0, 'no volume discount';

  n := public.create_monthly_drafts('2026-03-01', '2026-04-03', '2026-04-24', 9001);
  assert n = 1, format('drafts %s (B has no March validations)', n);

  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000a1' and period_month = '2026-03-01';
  assert i.total_yen = 2050, format('invoice total %s', i.total_yen);
  assert i.tax_yen = 186, format('tax %s (floor 2050×10/110)', i.tax_yen);
  assert i.volume_rate = 0 and i.gross_yen = 2050 and i.validation_count = 5, 'invoice header';

  select count(*) into k from public.invoice_lines where invoice_id = i.id;
  assert k = 2, format('lines %s (one per value, no 数量割引 line)', k);
  select * into l from public.invoice_lines where invoice_id = i.id and discount_code = '1h';
  assert l.quantity = 3 and l.amount_yen = 500 and l.unit_yen is null, format('1h line %s × %s = %s', l.quantity, l.unit_yen, l.amount_yen);
  assert l.description = '駐車場利用料金（認証額300円・割引実額）', l.description;
  select * into l from public.invoice_lines where invoice_id = i.id and discount_code = '3h';
  assert l.quantity = 2 and l.amount_yen = 1550, format('3h line %s = %s', l.quantity, l.amount_yen);
  select sum(amount_yen) into k from public.invoice_lines where invoice_id = i.id;
  assert k = i.total_yen, 'lines add up to the total';

  assert not exists (select 1 from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000b2'), 'no invoice for B';
  raise notice 'rule B invoices: all checks passed';
end $$;
rollback;
