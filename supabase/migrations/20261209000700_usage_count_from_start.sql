-- 3 months without usage (owner, 2026-12-09): no shop can use its QR割引発券機 before the new system starts on
-- 2027-02-02, so the count starts on the later of the approval date and 2027-02-02 (also the reset date and the
-- last usage, as before). Same function as 20261209000300 otherwise.

begin;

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
                    date '2027-02-02', p.usage_check_from, u.last_used) as counted_from
      from public.partners p
      left join used u on u.partner_id = p.id
     where p.status in ('approved', 'active')
  )
  select b.id, b.last_used, b.counted_from,
         b.counted_from <= ((now() at time zone 'Asia/Tokyo')::date - interval '3 months')::date
    from base b
   where (select private.is_admin()) or coalesce((select auth.role()), '') = 'service_role';
$function$;

commit;
