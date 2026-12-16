-- Security audit finding 1 (Jose 2026-12-16: "fix #1 first").
--
-- Before: a session that had passed only a shop's password (aal1) could register a NEW authenticator app, enter its
-- code, reach aal2, and private.my_partner_id() accepted aal2. A stolen password alone opened the shop's data.
--
-- Now a shop's authenticator app counts only if it was registered from a session that had already passed the email
-- code (or a remembered device). Such an app is listed in private.approved_factors. For shops, aal2 alone no longer
-- opens anything: after the app code the server calls public.login_app_confirm, which marks the session in
-- private.verified_sessions only when the session's factor is approved, and the access token hook then adds
-- "login_verified": true as before. private.is_admin() is NOT changed: admins still use aal2.
--
-- Run in the Supabase SQL editor; nothing to switch on afterwards (the access token hook is unchanged).

create table if not exists private.approved_factors (
  factor_id uuid primary key references auth.mfa_factors (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  approved_at timestamptz not null default now()
);
alter table private.approved_factors enable row level security;

-- A session verified with the approved authenticator app is recorded with method 'app'.
alter table private.verified_sessions drop constraint if exists verified_sessions_method_check;
alter table private.verified_sessions add constraint verified_sessions_method_check check (method in ('email', 'device', 'app'));

-- The shop's approved, verified authenticator app (null = none: the email code is used).
create or replace function public.login_app_factor(p_user uuid)
returns uuid
language sql stable security definer set search_path = '' as $$
  select a.factor_id from private.approved_factors a
  join auth.mfa_factors f on f.id = a.factor_id and f.user_id = a.user_id and f.status = 'verified'
  where a.user_id = p_user
  order by a.approved_at desc
  limit 1;
$$;

-- After the app code (session aal2): 'ok' when the factor this session used is approved, or becomes approved now
-- because this session had already passed the email code or a remembered device. Otherwise 'refused'.
create or replace function public.login_app_confirm(p_user uuid, p_session uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_factor uuid;
begin
  select s.factor_id into v_factor
  from auth.sessions s
  join auth.mfa_factors f on f.id = s.factor_id and f.user_id = s.user_id and f.status = 'verified'
  where s.id = p_session and s.user_id = p_user and s.aal = 'aal2';
  if v_factor is null then return 'refused'; end if;
  if exists (select 1 from private.approved_factors where factor_id = v_factor and user_id = p_user) then
    insert into private.verified_sessions (session_id, user_id, method)
    values (p_session, p_user, 'app')
    on conflict (session_id) do nothing;
    return 'ok';
  end if;
  if exists (select 1 from private.verified_sessions where session_id = p_session and user_id = p_user) then
    insert into private.approved_factors (factor_id, user_id)
    values (v_factor, p_user)
    on conflict (factor_id) do nothing;
    return 'ok';
  end if;
  return 'refused';
end;
$$;

revoke all on function public.login_app_factor(uuid) from public, anon, authenticated;
revoke all on function public.login_app_confirm(uuid, uuid) from public, anon, authenticated;
grant execute on function public.login_app_factor(uuid) to service_role;
grant execute on function public.login_app_confirm(uuid, uuid) to service_role;

-- Partner data: only a session the database marked (email code, remembered device, approved app).
-- Copied from the database (pg_get_functiondef, 2026-12-16); the aal2 line is removed.
create or replace function private.my_partner_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.partner_id from public.profiles p
  where p.id = (select auth.uid())
    and coalesce((select auth.jwt() ->> 'login_verified'), '') = 'true';
$$;
