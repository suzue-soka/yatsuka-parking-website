-- Document numbers (owner, 2026-12-02): <letters><YYYYMM>-<6 digits>, e.g. DR202609-000001.
--   NK  partner store invoices (認証機)          was INV-YYYY-NNNNNN
--   EQ  equipment invoices                       was EQ-YYYY-NNNNNN
--   EN  delivery notes (納品書)                   was DN-YYYY-NNNNNN
--   CN  cancellation invoices (赤伝)              was CN-YYYY-NNNNNN
--   DR  driver invoices (unpaid exits, accidents) new
-- YYYYMM is the document's date (issue / shipment date). The 6-digit number restarts at 000001 on
-- 1 April, the start of 鈴江's fiscal year (April to March), and runs across the months of that year.
-- Safe to run twice.

create or replace function public.next_doc_no(p_code text, p_date date) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v int;
  v_date date := coalesce(p_date, (now() at time zone 'Asia/Tokyo')::date);
  v_key text := p_code || '-FY' || extract(year from (v_date - interval '3 months'))::int;
begin
  if p_code !~ '^[A-Z]{2}$' then raise exception 'bad document code %', p_code; end if;
  insert into public.invoice_counters (prefix) values (v_key) on conflict do nothing;
  update public.invoice_counters set last_no = last_no + 1 where prefix = v_key returning last_no into v;
  return p_code || to_char(v_date, 'YYYYMM') || '-' || lpad(v::text, 6, '0');
end;
$$;
revoke all on function public.next_doc_no(text, date) from public, anon, authenticated;
grant execute on function public.next_doc_no(text, date) to service_role;

-- The old helper stays for any function not rewritten below: it now gives the new format, dated today (JST).
create or replace function public.next_invoice_no(p_prefix text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text := split_part(p_prefix, '-', 1);
begin
  v_code := case v_code when 'INV' then 'NK' when 'DN' then 'EN' else v_code end;
  return public.next_doc_no(v_code, null);
end;
$$;
revoke all on function public.next_invoice_no(text) from public, anon, authenticated;
grant execute on function public.next_invoice_no(text) to service_role;

-- Every function that numbers a document calls next_invoice_no('XX-' || extract(year from <date>)::int).
-- Rewrite those calls to next_doc_no('<code>', <date>) so the month is the document's own date.
do $$
declare
  f record;
  v_def text;
  v_new text;
begin
  for f in
    select p.oid, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       and p.proname not in ('next_invoice_no', 'next_doc_no')
       and pg_get_functiondef(p.oid) like '%next_invoice_no(%'
  loop
    v_def := pg_get_functiondef(f.oid);
    v_new := v_def;
    v_new := regexp_replace(v_new, 'next_invoice_no\(''INV-''\s*\|\|\s*extract\(year from ([a-z_]+)\)::int\)', 'next_doc_no(''NK'', \1)', 'g');
    v_new := regexp_replace(v_new, 'next_invoice_no\(''EQ-''\s*\|\|\s*extract\(year from ([a-z_]+)\)::int\)', 'next_doc_no(''EQ'', \1)', 'g');
    v_new := regexp_replace(v_new, 'next_invoice_no\(''DN-''\s*\|\|\s*extract\(year from ([a-z_]+)\)::int\)', 'next_doc_no(''EN'', \1)', 'g');
    v_new := regexp_replace(v_new, 'next_invoice_no\(''CN-''\s*\|\|\s*extract\(year from ([a-z_]+)\)::int\)', 'next_doc_no(''CN'', \1)', 'g');
    if v_new <> v_def then
      execute v_new;
      raise notice 'renumbered: %', f.proname;
    end if;
  end loop;
end;
$$;

-- Check: should list no function (all calls rewritten).
select p.proname as still_old_style
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.prokind = 'f' and p.proname not in ('next_invoice_no', 'next_doc_no')
   and pg_get_functiondef(p.oid) like '%next_invoice_no(%';
