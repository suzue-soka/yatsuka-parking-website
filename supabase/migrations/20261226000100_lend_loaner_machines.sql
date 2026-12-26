-- Lending screen (owner, 2026-12-26): one press lends every chosen loaner to one shop on one day. Each machine
-- gets its own loan row (both its Btn. IDs are billed to the shop, through private.store_owners) and its own
-- receipt number, through save_machine_loan as it is in production (pg_get_functiondef, 2026-12-26). It runs as
-- one transaction: if one machine cannot be lent, none is, and no receipt number is used.

create or replace function public.lend_loaner_machines(p_store_nos integer[], p_partner uuid, p_lent_on date, p_note text)
 returns bigint[]
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_ids bigint[] := '{}'; v_no integer;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_store_nos is null or cardinality(p_store_nos) = 0 then raise exception 'no loaner chosen'; end if;
  foreach v_no in array (select array_agg(distinct x order by x) from unnest(p_store_nos) x) loop
    v_ids := v_ids || public.save_machine_loan(null, v_no, p_partner, p_lent_on, null, p_note);
  end loop;
  return v_ids;
end;
$function$;

revoke all on function public.lend_loaner_machines(integer[], uuid, date, text) from public, anon;
grant execute on function public.lend_loaner_machines(integer[], uuid, date, text) to authenticated;
