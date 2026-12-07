-- Application review (owner, 2026-12-07): besides approve and reject, the admin can ask the applicant
-- for changes. The application stays 'applied'; the request and its text are kept on the partner row.
alter table public.partners
  add column if not exists changes_requested_at timestamptz,
  add column if not exists changes_note text;

create or replace function public.request_application_changes(p_partner uuid, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if nullif(trim(p_note), '') is null then raise exception 'note required'; end if;
  update public.partners set changes_requested_at = now(), changes_note = trim(p_note), reviewed_by = auth.uid()
   where id = p_partner and status = 'applied';
  if not found then raise exception 'application not found or already reviewed'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'request_application_changes', 'partner', p_partner::text, jsonb_build_object('note', trim(p_note)));
end;
$function$;

revoke all on function public.request_application_changes(uuid, text) from public, anon;
grant execute on function public.request_application_changes(uuid, text) to authenticated, service_role;
