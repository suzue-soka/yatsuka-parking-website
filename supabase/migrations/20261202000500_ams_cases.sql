-- AMS reports for cars that left without paying (料金請求) and accidents (事故・盗難) — owner, 2026-12-02.
-- The office PC reads AMS's 対応報告書 emails, opens the HENNGE link for the personal data and sends both
-- to /api/ams/ingest (service role). The admin builds a driver invoice (DR…) from a case.
-- Needs public.next_doc_no (migration 20261202000400_document_numbers). Safe to run twice.

create table if not exists public.ams_cases (
  id bigint generated always as identity primary key,
  reception_no text not null unique,          -- 受付No. (digits only)
  kind text not null check (kind in ('unpaid', 'accident')),
  categories text[] not null default '{}',     -- 事象項目
  urgent boolean not null default false,
  important boolean not null default false,
  occurred_at timestamptz,                     -- 発生日時
  completed_at timestamptz,                    -- 完了日時
  location text,                               -- 設置場所名称 (精算機②, 発券機①)
  equipment text,                              -- 設置機器名称
  comment text,                                -- コメント (several lines)
  report_text text,                            -- the whole email body
  email_subject text,
  gmail_id text,
  -- Personal data from the HENNGE file (null until fetched or when AMS left it empty)
  personal_fetched_at timestamptz,
  user_name text,
  user_kana text,
  phone text,
  postal_code text,
  address text,
  receipt_name text,                           -- 領収証宛名
  entered_at text,                             -- 入庫日時 as written
  exited_at text,                              -- 出庫日時 as written
  parking_fee_yen int,                         -- 駐車料金
  claim_yen int,                               -- 請求金額
  plate text,                                  -- 車両番号, else 車番 from the comment
  status text not null default 'new' check (status in ('new', 'contacted', 'invoiced', 'paid', 'closed')),
  status_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ams_cases_status_idx on public.ams_cases (status, kind);

alter table public.ams_cases enable row level security;
drop policy if exists ams_cases_admin on public.ams_cases;
create policy ams_cases_admin on public.ams_cases for select to authenticated using ((select private.is_admin()));
revoke all on public.ams_cases from anon;
revoke insert, update, delete on public.ams_cases from authenticated;

create table if not exists public.driver_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_no text not null unique,             -- DR202612-000001
  case_id bigint references public.ams_cases (id),
  status text not null default 'issued' check (status in ('issued', 'paid', 'cancelled')),
  recipient_name text not null,
  recipient_postal text,
  recipient_address text,
  issued_on date not null,
  due_on date not null,
  tax_mode text not null check (tax_mode in ('exclusive', 'inclusive')), -- parts: +10%; parking fee: tax included
  lines jsonb not null,                        -- [{description, quantity, unit_yen, amount_yen, sub: [..]}]
  subtotal_yen int not null,
  tax_yen int not null,
  total_yen int not null,
  created_at timestamptz not null default now(),
  created_by uuid
);
create index if not exists driver_invoices_case_idx on public.driver_invoices (case_id);

alter table public.driver_invoices enable row level security;
drop policy if exists driver_invoices_admin on public.driver_invoices;
create policy driver_invoices_admin on public.driver_invoices for select to authenticated using ((select private.is_admin()));
revoke all on public.driver_invoices from anon;
revoke insert, update, delete on public.driver_invoices from authenticated;

-- Admin: case status (新規 / 連絡済み / 請求済み / 入金済み / 対応不要).
create or replace function public.set_ams_case_status(p_id bigint, p_status text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_before text;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('new', 'contacted', 'invoiced', 'paid', 'closed') then raise exception 'unknown status'; end if;
  select status into v_before from public.ams_cases where id = p_id for update;
  if not found then raise exception 'case not found'; end if;
  update public.ams_cases set status = p_status, status_changed_at = now(), updated_at = now() where id = p_id;
  if p_status = 'paid' then
    update public.driver_invoices set status = 'paid' where case_id = p_id and status = 'issued';
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_ams_case_status', 'ams_case', p_id::text, jsonb_build_object('before', v_before, 'status', p_status));
end;
$$;

-- Admin: issue a driver invoice. Lines: [{description, quantity, unit_yen, sub}] (amounts computed here).
--   exclusive: subtotal = Σ lines, tax = floor(subtotal × 10%), total = subtotal + tax
--   inclusive: total = Σ lines, tax = floor(total × 10 / 110) (うち消費税), subtotal = total − tax
create or replace function public.issue_driver_invoice(
  p_case bigint, p_name text, p_postal text, p_address text, p_issued date, p_due date, p_tax_mode text, p_lines jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_lines jsonb := '[]'::jsonb;
  l jsonb;
  v_qty int; v_unit int; v_sum int := 0;
  v_sub int; v_tax int; v_total int;
  v_id uuid;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'name required'; end if;
  if p_issued is null or p_due is null then raise exception 'dates required'; end if;
  if p_due < p_issued then raise exception 'due date before issue date'; end if;
  if p_tax_mode not in ('exclusive', 'inclusive') then raise exception 'unknown tax mode'; end if;
  if jsonb_typeof(p_lines) <> 'array' or jsonb_array_length(p_lines) = 0 then raise exception 'no lines'; end if;
  for l in select * from jsonb_array_elements(p_lines) loop
    v_qty := (l->>'quantity')::int;
    v_unit := (l->>'unit_yen')::int;
    if coalesce(trim(l->>'description'), '') = '' or v_qty is null or v_qty <= 0 or v_unit is null or v_unit < 0 then
      raise exception 'bad line %', l;
    end if;
    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
      'description', trim(l->>'description'), 'quantity', v_qty, 'unit_yen', v_unit, 'amount_yen', v_qty * v_unit,
      'sub', coalesce(l->'sub', '[]'::jsonb)));
    v_sum := v_sum + v_qty * v_unit;
  end loop;
  if p_tax_mode = 'exclusive' then
    v_sub := v_sum; v_tax := floor(v_sum * 0.1); v_total := v_sum + v_tax;
  else
    v_total := v_sum; v_tax := floor(v_sum * 10 / 110.0); v_sub := v_sum - v_tax;
  end if;
  insert into public.driver_invoices (invoice_no, case_id, recipient_name, recipient_postal, recipient_address,
    issued_on, due_on, tax_mode, lines, subtotal_yen, tax_yen, total_yen, created_by)
  values (public.next_doc_no('DR', p_issued), p_case, trim(p_name), nullif(trim(p_postal), ''), nullif(trim(p_address), ''),
    p_issued, p_due, p_tax_mode, v_lines, v_sub, v_tax, v_total, auth.uid())
  returning id into v_id;
  if p_case is not null then
    update public.ams_cases set status = 'invoiced', status_changed_at = now(), updated_at = now() where id = p_case;
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'issue_driver_invoice', 'driver_invoice', v_id::text, jsonb_build_object('case', p_case, 'total', v_total));
  return v_id;
end;
$$;

-- Admin: cancel an issued driver invoice (typed wrong); the number is not reused.
create or replace function public.cancel_driver_invoice(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_case bigint;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.driver_invoices set status = 'cancelled' where id = p_id and status = 'issued' returning case_id into v_case;
  if not found then raise exception 'invoice not found or not issued'; end if;
  if v_case is not null then
    update public.ams_cases set status = 'contacted', status_changed_at = now(), updated_at = now()
     where id = v_case and status = 'invoiced';
  end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'cancel_driver_invoice', 'driver_invoice', p_id::text, '{}'::jsonb);
end;
$$;

revoke all on function public.set_ams_case_status(bigint, text) from public, anon;
revoke all on function public.issue_driver_invoice(bigint, text, text, text, date, date, text, jsonb) from public, anon;
revoke all on function public.cancel_driver_invoice(uuid) from public, anon;
grant execute on function public.set_ams_case_status(bigint, text) to authenticated;
grant execute on function public.issue_driver_invoice(bigint, text, text, text, date, date, text, jsonb) to authenticated;
grant execute on function public.cancel_driver_invoice(uuid) to authenticated;
