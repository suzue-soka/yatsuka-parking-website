-- Park Direct's data overrides 鈴江's monthly records (owner, 2026-12-20).
-- 1. A 鈴江 car that has moved to Park Direct is deleted, not kept as 'moved' (the site deletes it when a
--    Park Direct car has the same plate or the same name; the 移行済みにする button deletes it too).
--    Park Direct cars keep, in moved_from, which 鈴江 car they replaced, so one contract replaces one car.
-- 2. フリガナ: kana_auto marks a reading the site guessed (editable on /admin/monthly).
-- 3. The 鈴江 rows already marked moved are deleted (owner's OK, 2026-12-20).
-- 4. Switchover emails whose contract page had no whole plate are offered again to the office PC.
-- Run after the code is live. Safe to run twice.

alter table public.monthly_cars add column if not exists moved_from text;
alter table public.monthly_cars add column if not exists kana_auto boolean not null default false;

-- Park Direct cars that already replaced a 鈴江 car still marked moved (from the switchover log).
update public.monthly_cars p
   set moved_from = concat_ws(' / ', s.customer_name, nullif(concat_ws(' ', s.plate_office, s.plate_class, s.plate_kana, s.plate_number), ''))
  from public.audit_log a
  join public.monthly_cars s on s.id = (a.detail->>'suzueMoved')::bigint and s.source = 'suzue' and s.status = 'moved'
 where a.action = 'auto_parkdirect_switch'
   and a.detail->>'suzueMoved' is not null
   and p.id = (a.detail->>'parkDirectCar')::bigint
   and p.moved_from is null;

-- The deleted rows stay readable in the audit log.
insert into public.audit_log (actor, action, entity, entity_id, detail)
select null, 'delete_moved_suzue_car', 'monthly_car', id::text, jsonb_build_object('deleted', to_jsonb(m))
  from public.monthly_cars m
 where source = 'suzue' and status = 'moved';
delete from public.monthly_cars where source = 'suzue' and status = 'moved';

-- Admin buttons. 'moved' deletes the 鈴江 car (its data is kept in the audit log).
create or replace function public.set_monthly_car_status(p_id bigint, p_status text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_source text; v_before text; v_row jsonb;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_status not in ('active', 'moved', 'cancelled') then raise exception 'unknown status'; end if;
  select source, status, to_jsonb(m) into v_source, v_before, v_row from public.monthly_cars m where id = p_id for update;
  if not found then raise exception 'car not found'; end if;
  if p_status = 'moved' and v_source <> 'suzue' then raise exception 'only a 鈴江 car can be marked moved'; end if;
  if p_status = 'moved' then
    delete from public.monthly_cars where id = p_id;
    insert into public.audit_log (actor, action, entity, entity_id, detail)
    values (auth.uid(), 'delete_moved_suzue_car', 'monthly_car', p_id::text, jsonb_build_object('deleted', v_row));
    return;
  end if;
  update public.monthly_cars
     set status = p_status, status_changed_at = now(), updated_at = now(), updated_by = auth.uid()
   where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_monthly_car_status', 'monthly_car', p_id::text,
          jsonb_build_object('before', v_before, 'status', p_status));
end;
$function$;

-- Admin: correct a フリガナ (full-width katakana, long mark, middle dot, spaces). Empty clears it.
create or replace function public.set_monthly_car_kana(p_id bigint, p_kana text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_kana text := nullif(btrim(regexp_replace(coalesce(p_kana, ''), '\s+', ' ', 'g')), '');
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if v_kana is not null and v_kana !~ '^[ァ-ヺー・ ]+$' then raise exception 'katakana only'; end if;
  update public.monthly_cars
     set customer_kana = v_kana, kana_auto = false, updated_at = now(), updated_by = auth.uid()
   where id = p_id;
  if not found then raise exception 'car not found'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_monthly_car_kana', 'monthly_car', p_id::text, jsonb_build_object('kana', v_kana));
end;
$function$;
revoke all on function public.set_monthly_car_kana(bigint, text) from public, anon;
grant execute on function public.set_monthly_car_kana(bigint, text) to authenticated;

-- Switchover emails not applied because the contract page had no whole plate: the office PC reads them
-- again on its next run (every 15 minutes).
update public.parkdirect_notices
   set sync_detail = null
 where kind = 'switch' and synced_at is null and sync_detail->>'error' = 'read';
