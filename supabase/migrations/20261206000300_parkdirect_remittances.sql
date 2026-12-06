-- Park Direct 送金明細 (monthly transfer detail), one row per month (owner, 2026-12-06).
-- The office PC job downloads each month's file from Park Direct's 送金明細ファイル一覧 and sends it
-- to /api/parkdirect/remittance, which stores the summary and the per-contract rows here. Read by
-- the admin only (revenue). Amounts include tax. Safe to run twice.

create table if not exists public.parkdirect_remittances (
  month text primary key check (month ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),  -- 決済分 (payments of this month)
  issued_on date,                    -- 発行日
  transfer_on date,                  -- 送金予定日
  total_yen integer not null,        -- 合計送金額 (税込)
  items jsonb not null,              -- [{ group, label, yen }] from サマリレポート
  contract_rows jsonb not null,      -- 契約単位明細: [{ space, contract, name, start, end, type, item, taxed, billed, adjust, yen, note }]
  file_name text,
  imported_at timestamptz not null default now()
);

alter table public.parkdirect_remittances enable row level security;
drop policy if exists parkdirect_remittances_admin on public.parkdirect_remittances;
create policy parkdirect_remittances_admin on public.parkdirect_remittances for select to authenticated using ((select private.is_admin()));
revoke all on public.parkdirect_remittances from anon;
revoke insert, update, delete on public.parkdirect_remittances from authenticated;
