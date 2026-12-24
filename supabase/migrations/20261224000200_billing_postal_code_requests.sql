-- The shop's change request may carry the billing postcode, and approving it applies it (owner, 2026-12-24 JST).
-- Policy and function written from the live definitions (pg_policy / pg_get_functiondef, 2026-12-24); only
-- billing_postal_code is new.

drop policy change_requests_insert on public.change_requests;
create policy change_requests_insert on public.change_requests for insert to authenticated
  with check (partner_id = (select private.my_partner_id()) and created_by = (select auth.uid()) and status = 'pending'
              and changes ?| array['name', 'name_kana', 'representative', 'postal_code', 'address', 'billing_name', 'billing_postal_code', 'billing_address', 'permission_b']
              and not (changes - array['name', 'name_kana', 'representative', 'postal_code', 'address', 'billing_name', 'billing_postal_code', 'billing_address', 'permission_b'] <> '{}'::jsonb)
              and (not changes ? 'permission_b' or jsonb_typeof(changes->'permission_b') = 'boolean'));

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
      name                = coalesce(nullif(trim(r.changes->>'name'), ''), name),
      name_kana           = coalesce(nullif(trim(r.changes->>'name_kana'), ''), name_kana),
      representative      = coalesce(nullif(trim(r.changes->>'representative'), ''), representative),
      postal_code         = coalesce(nullif(trim(r.changes->>'postal_code'), ''), postal_code),
      address             = coalesce(nullif(trim(r.changes->>'address'), ''), address),
      billing_name        = coalesce(nullif(trim(r.changes->>'billing_name'), ''), billing_name),
      billing_postal_code = coalesce(nullif(trim(r.changes->>'billing_postal_code'), ''), billing_postal_code),
      billing_address     = coalesce(nullif(trim(r.changes->>'billing_address'), ''), billing_address),
      permission_b        = coalesce((r.changes->>'permission_b')::boolean, permission_b)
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
