-- Fixed monthly income shown on the admin revenue page (owner, 2026-12-06), e.g. the rent Times
-- pays for its car share spaces. One row per amount and period; a change of amount = close the old
-- row (to_month) and add a new one. Entered by SQL; read by the admin only. Amounts include tax.
-- Safe to run twice.

create table if not exists public.fixed_incomes (
  id bigint generated always as identity primary key,
  source text not null check (source in ('times_car_share')),
  monthly_yen integer not null check (monthly_yen > 0),
  from_month date not null check (from_month = date_trunc('month', from_month)::date),
  to_month date check (to_month is null or (to_month = date_trunc('month', to_month)::date and to_month >= from_month)),
  note text,
  created_at timestamptz not null default now()
);

alter table public.fixed_incomes enable row level security;
drop policy if exists fixed_incomes_admin on public.fixed_incomes;
create policy fixed_incomes_admin on public.fixed_incomes for select to authenticated using ((select private.is_admin()));
revoke all on public.fixed_incomes from anon;
revoke insert, update, delete on public.fixed_incomes from authenticated;
