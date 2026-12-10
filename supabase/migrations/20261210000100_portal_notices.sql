-- Partner portal bell (owner, 2026-12-10): when the shop last opened its notifications.
-- The events themselves (invoice issued, inquiry answered, request decided) are read from the
-- tables the shop can already see; only the "seen" time is new.
alter table public.profiles add column if not exists notices_seen_at timestamptz;

create or replace function public.mark_notices_seen()
returns void
language sql security definer set search_path = '' as $$
  update public.profiles set notices_seen_at = now() where id = (select auth.uid());
$$;
revoke all on function public.mark_notices_seen() from public, anon;
grant execute on function public.mark_notices_seen() to authenticated;
