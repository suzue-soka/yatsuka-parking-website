-- Time tickets (owner, 2026-12-24): shops choose 1, 2 or 3 hours for a button, a true time discount, instead of
-- the 400円, 800円 and 1,200円 amounts. The shop pays the yen the ticket actually took off the fee (rule B, from
-- the validations data); after those hours charging starts again. A button's value is stored as 'h1', 'h2' or
-- 'h3'. Amounts in yen and 'full' (全額無料) stay as they are.
-- The two functions changed below are taken from the database as it is (pg_get_functiondef) and changed in place.

-- 1. A button may hold a time ticket.
alter table public.store_numbers drop constraint if exists store_numbers_value_check;
alter table public.store_numbers add constraint store_numbers_value_check
  check (value is null or value = 'full' or value in ('h1', 'h2', 'h3') or value ~ '^[1-9][0-9]*$');

-- 2. Discount types for the time tickets, so invoices and the portal can name them (no fixed amount: 0).
--    The old paper-ticket codes 1h, 2h, 3h (1時間無料 300円 …) are not touched.
insert into public.discount_types (code, label, hours, unit_yen, sort, listed) values
  ('h1', '1時間', 1, 0, 10, false),
  ('h2', '2時間', 2, 0, 11, false),
  ('h3', '3時間', 3, 0, 12, false)
on conflict (code) do nothing;

-- 3. Discount code of a button value: a time ticket keeps its own code.
do $do$
declare d text; n text;
begin
  d := pg_get_functiondef('private.value_code(text)'::regprocedure);
  if position('''h1'', ''h2'', ''h3''' in d) = 0 then
    n := replace(d,
      $a$if p_value = 'full' then return 'full'; end if;$a$,
      $b$if p_value = 'full' then return 'full'; end if;
  if p_value in ('h1', 'h2', 'h3') then return p_value; end if;$b$);
    if n = d then raise exception 'value_code: the full line was not found'; end if;
    execute n;
  end if;

-- 4. Invoice line of a time ticket: 「駐車場利用料金（3時間・割引実額）」.
  d := pg_get_functiondef('public.create_monthly_drafts(date,date,date,bigint)'::regprocedure);
  if position('時間・割引実額' in d) = 0 then
    n := replace(d,
      $a$case when l.code = 'full' then '駐車場利用料金（全額無料・割引実額）'$a$,
      $b$case when l.code = 'full' then '駐車場利用料金（全額無料・割引実額）' when l.code in ('h1', 'h2', 'h3') then '駐車場利用料金（' || substr(l.code, 2) || '時間・割引実額）'$b$);
    if n = d then raise exception 'create_monthly_drafts: the invoice line text was not found'; end if;
    execute n;
  end if;
end;
$do$;
