-- After approval (owner, 2026-12-09):
-- 1. Each email to Amano is recorded with its result and time; admin is warned until a failed one is resent.
-- 2. Approved shops with no usage for 3 months are flagged, counted from approval. Usage in the data clears
--    the flag; admin can also clear it by hand, which restarts the 3 months.
-- 3. A shop that is 承認済み (approved) is set to 利用中 (in service) by the first ParkingWeb discount with one
--    of its Btn. IDs; a discount above the value ordered for that button is shown to admin.

begin;

create table if not exists public.amano_mails (
  id bigserial primary key,
  partner_id uuid not null references public.partners(id) on delete cascade,
  request_id bigint,
  result text not null check (result in ('sent', 'unset', 'failed')),
  error text,
  sent_by uuid,
  at timestamptz not null default now()
);
create index if not exists amano_mails_partner on public.amano_mails (partner_id, at desc);
alter table public.amano_mails enable row level security;
drop policy if exists amano_mails_admin on public.amano_mails;
create policy amano_mails_admin on public.amano_mails for select to authenticated using (private.is_admin());

-- Day from which the 3 months without usage are counted again (set by admin's button)
alter table public.partners add column if not exists usage_check_from date;

-- One row per approved / in-service shop: last day with a discount, the day the 3 months count from,
-- and whether the 3 months have passed without usage.
create or replace function public.partner_usage_watch()
 returns table(partner_id uuid, last_used date, counted_from date, no_usage boolean)
 language sql
 stable security definer
 set search_path to ''
as $function$
  with used as (
    select so.partner_id, max((v.paid_at at time zone 'Asia/Tokyo')::date) as last_used
      from public.validations v
      join private.store_owners so
        on so.store_no = v.store_no
       and (v.paid_at at time zone 'Asia/Tokyo')::date >= so.from_day
       and (so.to_day is null or (v.paid_at at time zone 'Asia/Tokyo')::date < so.to_day)
     where not v.excluded
     group by so.partner_id
  ), base as (
    select p.id,
           u.last_used,
           greatest(coalesce((p.approved_at at time zone 'Asia/Tokyo')::date, p.active_from, (p.created_at at time zone 'Asia/Tokyo')::date),
                    p.usage_check_from, u.last_used) as counted_from
      from public.partners p
      left join used u on u.partner_id = p.id
     where p.status in ('approved', 'active')
  )
  select b.id, b.last_used, b.counted_from,
         b.counted_from <= ((now() at time zone 'Asia/Tokyo')::date - interval '3 months')::date
    from base b
   where (select private.is_admin()) or coalesce((select auth.role()), '') = 'service_role';
$function$;
revoke all on function public.partner_usage_watch() from public, anon;
grant execute on function public.partner_usage_watch() to authenticated, service_role;

create or replace function public.reset_usage_check(p_partner uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.partners set usage_check_from = (now() at time zone 'Asia/Tokyo')::date
   where id = p_partner and status in ('approved', 'active');
  if not found then raise exception 'shop not approved or in service'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'reset_usage_check', 'partner', p_partner::text, jsonb_build_object('from', (now() at time zone 'Asia/Tokyo')::date));
end;
$function$;
revoke all on function public.reset_usage_check(uuid) from public, anon;
grant execute on function public.reset_usage_check(uuid) to authenticated, service_role;

-- Buttons whose discounts in the data were above the value ordered for them (全額無料 buttons have no limit).
create or replace function public.button_value_issues()
 returns table(partner_id uuid, store_no integer, ordered_yen integer, max_discount_yen integer, times integer, last_at date)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select sn.partner_id, sn.store_no, (case when sn.value ~ '^[0-9]+$' then sn.value::int end), max(v.discount_yen)::int, count(*)::int,
         max((v.paid_at at time zone 'Asia/Tokyo')::date)
    from public.store_numbers sn
    join public.validations v
      on v.store_no = sn.store_no
     and (v.paid_at at time zone 'Asia/Tokyo')::date >= sn.valid_from
     and (sn.valid_to is null or (v.paid_at at time zone 'Asia/Tokyo')::date < sn.valid_to)
   where sn.value ~ '^[0-9]+$'
     and not v.excluded
     and v.discount_yen > (case when sn.value ~ '^[0-9]+$' then sn.value::int end)
     and ((select private.is_admin()) or coalesce((select auth.role()), '') = 'service_role')
   group by sn.partner_id, sn.store_no, sn.value;
$function$;
revoke all on function public.button_value_issues() from public, anon;
grant execute on function public.button_value_issues() to authenticated, service_role;

-- Called after each ParkingWeb import: approved shops with a discount on one of their Btn. IDs on or after
-- approval become 利用中 (in service) from the day of the first such discount.
create or replace function public.activate_partners_from_usage()
 returns table(partner_id uuid, first_used date)
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if coalesce((select auth.role()), '') <> 'service_role' and not private.is_admin() then raise exception 'not allowed'; end if;
  return query
  with first as (
    select p.id, min((v.paid_at at time zone 'Asia/Tokyo')::date) as day
      from public.partners p
      join public.store_numbers sn on sn.partner_id = p.id and sn.machine_no is not null
      join public.validations v
        on v.store_no = sn.store_no
       and (v.paid_at at time zone 'Asia/Tokyo')::date >= sn.valid_from
       and (sn.valid_to is null or (v.paid_at at time zone 'Asia/Tokyo')::date < sn.valid_to)
     where p.status = 'approved'
       and not v.excluded
       and (p.approved_at is null or v.paid_at >= p.approved_at)
     group by p.id
  ), done as (
    update public.partners p set status = 'active', active_from = f.day
      from first f where p.id = f.id and p.status = 'approved'
    returning p.id, f.day
  ), log as (
    insert into public.audit_log (actor, action, entity, entity_id, detail)
    select null, 'put_in_service_auto', 'partner', d.id::text, jsonb_build_object('from', d.day) from done d
  )
  select d.id, d.day from done d;
end;
$function$;
revoke all on function public.activate_partners_from_usage() from public, anon, authenticated;
grant execute on function public.activate_partners_from_usage() to service_role;

commit;
