-- Full-sign panel: the monthly contracts count follows the monthly contract cars list (owner, 2026-12-02).
-- Every change to public.monthly_cars (Park Direct customer list upload, a status button, a later
-- automatic sync) puts the number of active cars into parking_occupancy.monthly_contracts.
-- The panel's field stays editable: a typed number holds until the list changes next.
-- Safe to run twice.

create or replace function private.monthly_cars_count_to_panel() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_count int; v_before int;
begin
  select count(*) into v_count from public.monthly_cars where status = 'active';
  select monthly_contracts into v_before from public.parking_occupancy where id = 1;
  if v_before is distinct from v_count then
    update public.parking_occupancy
       set monthly_contracts = v_count, updated_at = now(), updated_by = auth.uid()
     where id = 1;
    insert into public.audit_log (actor, action, entity, entity_id, detail)
    values (auth.uid(), 'monthly_cars_count_to_panel', 'parking_occupancy', '1',
            jsonb_build_object('before', v_before, 'contracts', v_count));
  end if;
  return null;
end;
$$;

revoke all on function private.monthly_cars_count_to_panel() from public, anon, authenticated;

drop trigger if exists monthly_cars_count_to_panel on public.monthly_cars;
create trigger monthly_cars_count_to_panel
  after insert or update or delete on public.monthly_cars
  for each statement execute function private.monthly_cars_count_to_panel();

-- Bring the panel in line with the list now.
update public.parking_occupancy p
   set monthly_contracts = (select count(*) from public.monthly_cars where status = 'active'), updated_at = now()
 where p.id = 1;
