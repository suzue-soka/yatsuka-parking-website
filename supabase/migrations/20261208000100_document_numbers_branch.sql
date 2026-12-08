-- Document numbers (owner, 2026-12-08): <branch>-<code>-<YYYYMM>-<6 digits>, e.g. PKY-PS-202612-000001.
--   PKY (Parking Yatsuka): PS partner store program, AC accident invoice, DR unpaid fees invoice
--   SZE (Suzue):           GN general invoice, CN cancellation, EN energy (electricity, gas, water), NH 納品書
-- YYYYMM is the document's date (issue date; shipping date for NH). One counter per branch + code; it restarts
-- at 000001 on 1 April (fiscal year April to March) and runs across the months of that year.
-- The callers still pass the old two-letter codes; they are mapped here. Safe to run twice.

create or replace function public.doc_branch_code(p_code text) returns text
language sql immutable set search_path = '' as $$
  select case p_code
    when 'NK' then 'PKY-PS' when 'PS' then 'PKY-PS'
    when 'AC' then 'PKY-AC' when 'DR' then 'PKY-DR'
    when 'GN' then 'SZE-GN' when 'CN' then 'SZE-CN'
    when 'EN' then 'SZE-NH' when 'NH' then 'SZE-NH' -- EN here is the old 納品書 code; energy has its own function
    when 'EQ' then 'PKY-EQ'
  end
$$;

create or replace function public.next_doc_no(p_code text, p_date date) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v int;
  v_date date := coalesce(p_date, (now() at time zone 'Asia/Tokyo')::date);
  v_bc text := public.doc_branch_code(p_code);
  v_key text;
begin
  if v_bc is null then raise exception 'bad document code %', p_code; end if;
  v_key := v_bc || '-FY' || extract(year from (v_date - interval '3 months'))::int;
  insert into public.invoice_counters (prefix) values (v_key) on conflict do nothing;
  update public.invoice_counters set last_no = last_no + 1 where prefix = v_key returning last_no into v;
  return v_bc || '-' || to_char(v_date, 'YYYYMM') || '-' || lpad(v::text, 6, '0');
end;
$$;
revoke all on function public.next_doc_no(text, date) from public, anon, authenticated;
grant execute on function public.next_doc_no(text, date) to service_role;

-- Energy invoices of the 鈴江 real estate site (estate schema): SZE-EN. Admin only.
create or replace function public.next_energy_invoice_no(p_date date) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v int;
  v_date date := coalesce(p_date, (now() at time zone 'Asia/Tokyo')::date);
  v_key text := 'SZE-EN-FY' || extract(year from (v_date - interval '3 months'))::int;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  insert into public.invoice_counters (prefix) values (v_key) on conflict do nothing;
  update public.invoice_counters set last_no = last_no + 1 where prefix = v_key returning last_no into v;
  return 'SZE-EN-' || to_char(v_date, 'YYYYMM') || '-' || lpad(v::text, 6, '0');
end;
$$;
revoke all on function public.next_energy_invoice_no(date) from public, anon;
grant execute on function public.next_energy_invoice_no(date) to authenticated;

-- Callers: new codes; driver invoices get AC for an accident case, DR for unpaid fees (owner, 2026-12-08).
do $$
declare
  f record;
  v_def text;
  v_new text;
begin
  for f in
    select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f' and p.proname not in ('next_doc_no', 'doc_branch_code')
       and pg_get_functiondef(p.oid) like '%next_doc_no(%'
  loop
    v_def := pg_get_functiondef(f.oid);
    -- Old two-letter codes in the callers: NK -> PS, EN (納品書) -> NH.
    v_new := replace(replace(v_def, 'next_doc_no(''NK''', 'next_doc_no(''PS'''), 'next_doc_no(''EN''', 'next_doc_no(''NH''');
    v_new := replace(v_new, 'public.next_doc_no(p_code, p_issued)',
      'public.next_doc_no(case when p_code = ''DR'' and (select kind from public.ams_cases where id = p_case) = ''accident'' then ''AC'' else p_code end, p_issued)');
    if v_new <> v_def then
      execute v_new;
      raise notice 'renumbered: %', f.oid::regproc;
    end if;
  end loop;
end;
$$;
