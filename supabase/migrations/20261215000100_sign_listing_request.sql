-- Signs inside the car park (permission_b): no longer a direct switch on the partner-only page; the shop
-- asks in the change-request card and Suzue confirms (owner, 2026-12-15). Written from the live functions
-- (pg_get_functiondef, 2026-12-15).

-- 1. The shop can no longer set permission_b itself.
create or replace function public.update_my_contact(p jsonb)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare v_partner uuid := private.my_partner_id();
begin
  if v_partner is null then raise exception 'not a partner'; end if;
  update public.partners set
    contact_name = coalesce(nullif(trim(p->>'contact_name'), ''), contact_name),
    phone        = coalesce(nullif(trim(p->>'phone'), ''), phone),
    email        = coalesce(nullif(trim(p->>'email'), ''), email),
    website      = case when p ? 'website' then nullif(trim(p->>'website'), '') else website end,
    hours        = case when p ? 'hours' then nullif(trim(p->>'hours'), '') else hours end,
    holidays     = case when p ? 'holidays' then nullif(trim(p->>'holidays'), '') else holidays end,
    permission_a = coalesce((p->>'permission_a')::boolean, permission_a)
  where id = v_partner;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'update_contact', 'partner', v_partner::text, p);
end;
$function$;

-- 2. A change request may carry permission_b (true or false).
drop policy change_requests_insert on public.change_requests;
create policy change_requests_insert on public.change_requests for insert to authenticated
  with check (partner_id = (select private.my_partner_id()) and created_by = (select auth.uid()) and status = 'pending'
              and changes ?| array['name', 'name_kana', 'representative', 'address', 'billing_name', 'billing_address', 'permission_b']
              and not (changes - array['name', 'name_kana', 'representative', 'address', 'billing_name', 'billing_address', 'permission_b'] <> '{}'::jsonb)
              and (not changes ? 'permission_b' or jsonb_typeof(changes->'permission_b') = 'boolean'));

-- 3. Approving the request applies permission_b.
create or replace function public.review_change_request(p_id bigint, p_approve boolean, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r public.change_requests;
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  select * into r from public.change_requests where id = p_id and status = 'pending' for update;
  if r.id is null then raise exception 'request not found or already reviewed'; end if;
  if p_approve then
    update public.partners set
      name            = coalesce(nullif(trim(r.changes->>'name'), ''), name),
      name_kana       = coalesce(nullif(trim(r.changes->>'name_kana'), ''), name_kana),
      representative  = coalesce(nullif(trim(r.changes->>'representative'), ''), representative),
      address         = coalesce(nullif(trim(r.changes->>'address'), ''), address),
      billing_name    = coalesce(nullif(trim(r.changes->>'billing_name'), ''), billing_name),
      billing_address = coalesce(nullif(trim(r.changes->>'billing_address'), ''), billing_address),
      permission_b    = coalesce((r.changes->>'permission_b')::boolean, permission_b)
    where id = r.partner_id;
  end if;
  update public.change_requests
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
   where id = p_id;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), case when p_approve then 'approve_change' else 'reject_change' end, 'change_request', p_id::text, r.changes);
end;
$function$;
