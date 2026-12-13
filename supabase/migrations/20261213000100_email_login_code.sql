-- Shop login with a 6-digit code by email and remembered devices (owner, 2026-12-13).
--
-- After the password, a shop enters a code sent to its login email (or its authenticator app, if it set one up).
-- A device the shop chose to remember skips that step for 30 days. Supabase's own two-step login knows only the
-- authenticator app and SMS, so the email step is recorded here: a session that passed it is listed in
-- private.verified_sessions, and the access token hook below adds the claim "login_verified": true to its token.
-- private.my_partner_id() accepts that claim as well as aal2. private.is_admin() is NOT changed: admins still need
-- the authenticator app.
--
-- AFTER running this file, switch on the hook in Supabase (Authentication > Hooks,
-- https://supabase.com/dashboard/project/akwzolwbwbkcogqjyzpa/auth/hooks): Custom Access Token hook,
-- type Postgres, function public.custom_access_token_hook.
--
-- The functions below are for the server only (secret key); partners and visitors cannot call them.

create table if not exists private.login_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code_hash text not null,
  purpose text not null check (purpose in ('login', 'email_change')),
  attempts int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists private.verified_sessions (
  session_id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  method text not null check (method in ('email', 'device')),
  verified_at timestamptz not null default now()
);

create table if not exists private.trusted_devices (
  token_hash text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  last_used_at timestamptz
);
create index if not exists trusted_devices_user_idx on private.trusted_devices (user_id);

alter table private.login_codes enable row level security;
alter table private.verified_sessions enable row level security;
alter table private.trusted_devices enable row level security;

-- New code (replaces any earlier one). 'wait' = a code was sent less than 60 seconds ago.
create or replace function public.login_code_issue(p_user uuid, p_purpose text, p_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_created timestamptz;
begin
  if p_code !~ '^[0-9]{6}$' then raise exception 'bad code'; end if;
  select created_at into v_created from private.login_codes where user_id = p_user;
  if v_created is not null and v_created > now() - interval '60 seconds' then return 'wait'; end if;
  insert into private.login_codes (user_id, code_hash, purpose, expires_at)
  values (p_user, extensions.crypt(p_code, extensions.gen_salt('bf', 8)), p_purpose, now() + interval '10 minutes')
  on conflict (user_id) do update
    set code_hash = excluded.code_hash, purpose = excluded.purpose, attempts = 0, created_at = now(), expires_at = excluded.expires_at;
  -- Housekeeping
  delete from private.verified_sessions where verified_at < now() - interval '60 days';
  delete from private.trusted_devices where expires_at < now();
  return 'ok';
end;
$$;

-- Check a code: 'ok' (code used up), 'wrong', 'locked' (5 wrong tries) or 'expired' (none, old, or other purpose).
create or replace function public.login_code_check(p_user uuid, p_purpose text, p_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare r private.login_codes;
begin
  select * into r from private.login_codes where user_id = p_user for update;
  if not found or r.purpose <> p_purpose or r.expires_at < now() then return 'expired'; end if;
  if r.attempts >= 5 then return 'locked'; end if;
  if r.code_hash = extensions.crypt(coalesce(p_code, ''), r.code_hash) then
    delete from private.login_codes where user_id = p_user;
    return 'ok';
  end if;
  update private.login_codes set attempts = attempts + 1 where user_id = p_user;
  return case when r.attempts + 1 >= 5 then 'locked' else 'wrong' end;
end;
$$;

-- Record that this session passed the second step (email code or remembered device).
create or replace function public.login_session_verified(p_user uuid, p_session uuid, p_method text)
returns void
language sql security definer set search_path = '' as $$
  insert into private.verified_sessions (session_id, user_id, method)
  values (p_session, p_user, p_method)
  on conflict (session_id) do nothing;
$$;

-- Remember a device for 30 days (the device keeps the token in a cookie; only its hash is stored).
create or replace function public.login_device_trust(p_user uuid, p_token_hash text)
returns void
language sql security definer set search_path = '' as $$
  insert into private.trusted_devices (token_hash, user_id, expires_at)
  values (p_token_hash, p_user, now() + interval '30 days')
  on conflict (token_hash) do nothing;
$$;

-- true = this device is remembered for this user and the 30 days have not ended.
create or replace function public.login_device_check(p_user uuid, p_token_hash text)
returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.trusted_devices set last_used_at = now()
  where token_hash = p_token_hash and user_id = p_user and expires_at > now();
  return found;
end;
$$;

-- Forget every remembered device of a user (password set or changed, login email changed).
create or replace function public.login_devices_forget(p_user uuid)
returns void
language sql security definer set search_path = '' as $$
  delete from private.trusted_devices where user_id = p_user;
$$;

revoke all on function public.login_code_issue(uuid, text, text) from public, anon, authenticated;
revoke all on function public.login_code_check(uuid, text, text) from public, anon, authenticated;
revoke all on function public.login_session_verified(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.login_device_trust(uuid, text) from public, anon, authenticated;
revoke all on function public.login_device_check(uuid, text) from public, anon, authenticated;
revoke all on function public.login_devices_forget(uuid) from public, anon, authenticated;
grant execute on function public.login_code_issue(uuid, text, text) to service_role;
grant execute on function public.login_code_check(uuid, text, text) to service_role;
grant execute on function public.login_session_verified(uuid, uuid, text) to service_role;
grant execute on function public.login_device_trust(uuid, text) to service_role;
grant execute on function public.login_device_check(uuid, text) to service_role;
grant execute on function public.login_devices_forget(uuid) to service_role;

-- Access token hook: adds "login_verified": true to the token of a session that passed the email step.
create or replace function public.custom_access_token_hook(event jsonb)
returns jsonb
language plpgsql stable set search_path = '' as $$
declare v_claims jsonb := event -> 'claims';
begin
  if exists (
    select 1 from private.verified_sessions v
    where v.session_id = nullif(v_claims ->> 'session_id', '')::uuid
      and v.user_id = (event ->> 'user_id')::uuid
  ) then
    v_claims := jsonb_set(v_claims, '{login_verified}', 'true'::jsonb);
  end if;
  return jsonb_set(event, '{claims}', v_claims);
end;
$$;

-- Runs as supabase_auth_admin (Supabase advises against security definer for hooks): it may read only
-- private.verified_sessions.
revoke all on function public.custom_access_token_hook(jsonb) from public, anon, authenticated;
grant usage on schema public to supabase_auth_admin;
grant execute on function public.custom_access_token_hook(jsonb) to supabase_auth_admin;
grant usage on schema private to supabase_auth_admin;
grant select on private.verified_sessions to supabase_auth_admin;
drop policy if exists verified_sessions_auth_admin_read on private.verified_sessions;
create policy verified_sessions_auth_admin_read on private.verified_sessions
  as permissive for select to supabase_auth_admin using (true);

-- Partner data: two-step done with the authenticator app (aal2) OR with the email code / remembered device.
create or replace function private.my_partner_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select p.partner_id from public.profiles p
  where p.id = (select auth.uid())
    and (coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
         or coalesce((select auth.jwt() ->> 'login_verified'), '') = 'true');
$$;

-- Admin reset of a shop's two-step verification also forgets its remembered devices (owner, 2026-12-13).
-- Copied from the database (pg_get_functiondef, 2026-12-13); only the trusted_devices line is new.
create or replace function public.reset_partner_mfa(p_partner uuid)
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_users uuid[]; v_factors int;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select array_agg(id) into v_users from public.profiles where partner_id = p_partner and role = 'partner';
  if v_users is null then raise exception 'this partner has no account'; end if;
  delete from auth.mfa_factors where user_id = any (v_users);
  get diagnostics v_factors = row_count;
  delete from auth.sessions where user_id = any (v_users);
  delete from private.trusted_devices where user_id = any (v_users);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'reset_partner_mfa', 'partner', p_partner::text, jsonb_build_object('accounts', cardinality(v_users), 'factors', v_factors));
  return v_factors;
end;
$$;
