-- Security audit findings 2 to 7 (Jose 2026-12-16: "then #2 to #7"). Needs 20261216000100 first.
-- Functions below that already existed are copied from the database (pg_get_functiondef, 2026-12-16); the lines
-- marked "audit" are new.

-- Findings 2 and 7 (and 8): link a login account to a partner, server only.
-- 'admin' = the account is an administrator: refused, nothing changes.
-- 'other' = the account belongs to another partner: refused, nothing changes.
-- 'ok'    = linked. Any OTHER account of this partner is removed from it (its sessions, remembered devices and
--           verified sessions are deleted and its profile row with it), so after a new contact email is invited
--           the earlier login no longer opens the shop.
create or replace function public.link_partner_account(p_user uuid, p_partner uuid, p_lang text, p_actor uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_role text; v_partner uuid; v_old uuid[];
begin
  select role, partner_id into v_role, v_partner from public.profiles where id = p_user for update;
  if v_role = 'admin' then return 'admin'; end if;
  if v_partner is not null and v_partner <> p_partner then return 'other'; end if;
  select array_agg(id) into v_old from public.profiles
   where partner_id = p_partner and role = 'partner' and id <> p_user;
  if v_old is not null then
    delete from auth.sessions where user_id = any (v_old);
    delete from private.trusted_devices where user_id = any (v_old);
    delete from private.verified_sessions where user_id = any (v_old);
    delete from public.profiles where id = any (v_old);
  end if;
  insert into public.profiles (id, role, partner_id, preferred_lang)
  values (p_user, 'partner', p_partner, p_lang)
  on conflict (id) do update set partner_id = excluded.partner_id, preferred_lang = excluded.preferred_lang;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (p_actor, 'link_partner_account', 'partner', p_partner::text,
          jsonb_build_object('user', p_user, 'removed_accounts', coalesce(cardinality(v_old), 0)));
  return 'ok';
end;
$$;
revoke all on function public.link_partner_account(uuid, uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.link_partner_account(uuid, uuid, text, uuid) to service_role;

-- Findings 4 and 6: wrong email codes are counted per user across codes. 10 wrong codes within 24 hours stop the
-- email code for that user ('blocked') until the 24 hours have passed or Suzue resets the shop's two-step login.
create table if not exists private.login_failures (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  failed_at timestamptz not null default now()
);
create index if not exists login_failures_user_idx on private.login_failures (user_id, failed_at);
alter table private.login_failures enable row level security;

create or replace function private.login_blocked(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) >= 10 from private.login_failures
  where user_id = p_user and failed_at > now() - interval '24 hours';
$$;
revoke all on function private.login_blocked(uuid) from public, anon, authenticated;

-- New code (replaces any earlier one). 'wait' = a code was sent less than 60 seconds ago; 'blocked' (audit) = too
-- many wrong codes, no code is sent.
create or replace function public.login_code_issue(p_user uuid, p_purpose text, p_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare v_created timestamptz;
begin
  if p_code !~ '^[0-9]{6}$' then raise exception 'bad code'; end if;
  if private.login_blocked(p_user) then return 'blocked'; end if; -- audit
  select created_at into v_created from private.login_codes where user_id = p_user;
  if v_created is not null and v_created > now() - interval '60 seconds' then return 'wait'; end if;
  insert into private.login_codes (user_id, code_hash, purpose, expires_at)
  values (p_user, extensions.crypt(p_code, extensions.gen_salt('bf', 8)), p_purpose, now() + interval '10 minutes')
  on conflict (user_id) do update
    set code_hash = excluded.code_hash, purpose = excluded.purpose, attempts = 0, created_at = now(), expires_at = excluded.expires_at;
  -- Housekeeping
  delete from private.verified_sessions where verified_at < now() - interval '60 days';
  delete from private.trusted_devices where expires_at < now();
  delete from private.login_failures where failed_at < now() - interval '24 hours'; -- audit
  return 'ok';
end;
$$;

-- Check a code: 'ok' (code used up), 'wrong', 'locked' (5 wrong tries on this code), 'blocked' (audit: 10 wrong
-- codes within 24 hours) or 'expired' (none, old, or other purpose).
create or replace function public.login_code_check(p_user uuid, p_purpose text, p_code text)
returns text
language plpgsql security definer set search_path = '' as $$
declare r private.login_codes;
begin
  select * into r from private.login_codes where user_id = p_user for update;
  if not found or r.purpose <> p_purpose or r.expires_at < now() then return 'expired'; end if;
  if private.login_blocked(p_user) then return 'blocked'; end if; -- audit
  if r.attempts >= 5 then return 'locked'; end if;
  if r.code_hash = extensions.crypt(coalesce(p_code, ''), r.code_hash) then
    delete from private.login_codes where user_id = p_user;
    return 'ok';
  end if;
  update private.login_codes set attempts = attempts + 1 where user_id = p_user;
  insert into private.login_failures (user_id) values (p_user); -- audit
  if private.login_blocked(p_user) then return 'blocked'; end if; -- audit
  return case when r.attempts + 1 >= 5 then 'locked' else 'wrong' end;
end;
$$;

-- Admin reset of a shop's two-step login also lifts the wrong-code block (audit).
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
  delete from private.login_failures where user_id = any (v_users); -- audit
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'reset_partner_mfa', 'partner', p_partner::text, jsonb_build_object('accounts', cardinality(v_users), 'factors', v_factors));
  return v_factors;
end;
$$;
