-- Flat-fee partners (owner, 2026-12-02): a fixed monthly fee instead of rule B, and their store IDs are not
-- billed per use in the months the contract covers. Runs against a scratch database with all migrations
-- applied (see tests/db/README.md). Rolls back.
\set ON_ERROR_STOP on
begin;
insert into auth.users (id, email) values ('00000000-0000-0000-0000-00000000ad01', 'admin@example.com');
insert into public.profiles (id, role) values ('00000000-0000-0000-0000-00000000ad01', 'admin');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000ad01', true),
       set_config('request.jwt.claims', '{"aal":"aal2"}', true);

-- M: fixed 180,000円 before tax from 2026-03. D: 10 spaces × 5,000円 from 2026-04.
-- Y: 郵便局-like, 30,000円, sees its usage. R: an ordinary rule B store.
insert into public.partners (id, name, partner_code, status)
values ('00000000-0000-0000-0000-0000000000f1', '定額M', 'P9101', 'active'),
       ('00000000-0000-0000-0000-0000000000f2', '定額D', 'P9102', 'active'),
       ('00000000-0000-0000-0000-0000000000f3', '定額Y', 'P9103', 'active'),
       ('00000000-0000-0000-0000-0000000000f4', '通常R', 'P9104', 'active');
insert into public.store_numbers (store_no, partner_id, discount_code, valid_from)
values (911, '00000000-0000-0000-0000-0000000000f1', '1h', '2026-01-01'),
       (912, '00000000-0000-0000-0000-0000000000f2', '1h', '2026-01-01'),
       (913, '00000000-0000-0000-0000-0000000000f3', '1h', '2026-01-01'),
       (914, '00000000-0000-0000-0000-0000000000f4', '1h', '2026-01-01');
insert into public.import_runs (id, status) overriding system value values (9101, 'ok');

select public.save_flat_fee_contract(null, '00000000-0000-0000-0000-0000000000f1', '2026-03-01', null, 180000, null, null, false, null);
select public.save_flat_fee_contract(null, '00000000-0000-0000-0000-0000000000f2', '2026-04-15', null, null, 10, 5000, false, null);
select public.save_flat_fee_contract(null, '00000000-0000-0000-0000-0000000000f3', '2026-03-01', '2026-03-31', 30000, null, null, true, null);
do $$ begin
  begin
    perform public.save_flat_fee_contract(null, '00000000-0000-0000-0000-0000000000f1', '2026-05-01', null, 1000, null, null, false, null);
    assert false, 'overlapping contracts accepted';
  exception when exclusion_violation then null; end;
  begin
    perform public.save_flat_fee_contract(null, '00000000-0000-0000-0000-0000000000f4', '2026-05-01', null, 1000, 2, 300, false, null);
    assert false, 'amount and spaces × unit both accepted';
  exception when check_violation then null; end;
  assert (select from_month from public.flat_fee_contracts where partner_id = '00000000-0000-0000-0000-0000000000f2') = '2026-04-01',
    'a contract starts on the first of its month';
end $$;

insert into public.validations (store_no, ticket_type, paid_at, entered_at, quantity, discount_yen, occurrence, import_run_id)
values (911, 'QR', '2026-03-05 10:00+09', '2026-03-05 09:00+09', 1, 300, 1, 9101),
       (911, 'QR', '2026-03-06 10:00+09', '2026-03-06 09:00+09', 1, 300, 1, 9101),
       (912, 'QR', '2026-03-05 10:00+09', '2026-03-05 09:00+09', 1, 300, 1, 9101),  -- D before its contract: rule B
       (912, 'QR', '2026-04-05 10:00+09', '2026-04-05 09:00+09', 1, 300, 1, 9101),
       (913, 'QR', '2026-03-07 10:00+09', '2026-03-07 09:00+09', 1, 250, 1, 9101),
       (914, 'QR', '2026-03-07 10:00+09', '2026-03-07 09:00+09', 1, 300, 1, 9101);

do $$
declare c record; n int; i record; l record;
begin
  -- Admin sees the real usage and the flat fee as the charge.
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000f1', '2026-03-01');
  assert c.validation_count = 2 and c.gross_yen = 600 and c.total_yen = 198000, format('M March %s', row_to_json(c));
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000f2', '2026-03-01');
  assert c.total_yen = 300, format('D March is rule B %s', row_to_json(c));
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000f2', '2026-04-01');
  assert c.total_yen = 55000 and c.validation_count = 1, format('D April %s', row_to_json(c));

  n := public.create_monthly_drafts('2026-03-01', '2026-04-01', '2026-04-24', 9101);
  assert n = 4, format('March drafts %s (M, D, Y, R)', n);
  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000f1' and period_month = '2026-03-01';
  assert i.total_yen = 198000 and i.tax_yen = 18000 and i.validation_count = 0, format('M invoice %s', row_to_json(i));
  assert (select count(*) from public.invoice_lines where invoice_id = i.id) = 1, 'M has only the flat line';
  select * into l from public.invoice_lines where invoice_id = i.id;
  assert l.description = '駐車場定額利用料（2026年3月分）' and l.amount_yen = 198000, format('M line %s', row_to_json(l));
  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000f2' and period_month = '2026-03-01';
  assert i.total_yen = 300, format('D March invoice is rule B %s', i.total_yen);
  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000f3' and period_month = '2026-03-01';
  assert i.total_yen = 33000, format('Y invoice %s', i.total_yen);
  select * into i from public.invoices where partner_id = '00000000-0000-0000-0000-0000000000f4' and period_month = '2026-03-01';
  assert i.total_yen = 300, format('R invoice %s', i.total_yen);

  n := public.create_monthly_drafts('2026-04-01', '2026-05-01', '2026-05-25', 9101);
  assert n = 2, format('April drafts %s (M and D; Y ended in March, R had no use)', n);
  select * into l from public.invoice_lines il join public.invoices iv on iv.id = il.invoice_id
   where iv.partner_id = '00000000-0000-0000-0000-0000000000f2' and iv.period_month = '2026-04-01';
  assert l.description = '駐車場定額利用料（2026年4月分・10台×月額5,000円（税抜））' and l.amount_yen = 55000, format('D line %s', l.description);
  raise notice 'flat-fee partners (admin): all checks passed';
end $$;

-- M's staff do not see usage; Y's do.
insert into auth.users (id, email) values ('00000000-0000-0000-0000-0000000000e1', 'm@example.com'),
                                          ('00000000-0000-0000-0000-0000000000e3', 'y@example.com');
insert into public.profiles (id, role, partner_id)
values ('00000000-0000-0000-0000-0000000000e1', 'partner', '00000000-0000-0000-0000-0000000000f1'),
       ('00000000-0000-0000-0000-0000000000e3', 'partner', '00000000-0000-0000-0000-0000000000f3');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', true);
do $$ declare c record; begin
  assert (select count(*) from public.my_validations('2026-03-01', '2026-04-01')) = 0, 'M sees no usage';
  select * into c from public.monthly_charge('00000000-0000-0000-0000-0000000000f1', '2026-03-01');
  assert c.validation_count = 0 and c.gross_yen = 0 and c.total_yen = 198000, format('M own charge %s', row_to_json(c));
  assert (select count(*) from public.monthly_charge('00000000-0000-0000-0000-0000000000f3', '2026-03-01')) = 0, 'M cannot read Y';
end $$;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e3', true);
do $$ begin
  assert (select count(*) from public.my_validations('2026-03-01', '2026-04-01')) = 1, 'Y sees its usage';
  raise notice 'flat-fee partners (store view): all checks passed';
end $$;
rollback;
