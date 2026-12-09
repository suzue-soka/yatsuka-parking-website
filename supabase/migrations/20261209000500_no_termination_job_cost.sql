-- No job cost billed on termination (owner, 2026-12-09, Noriko's proposal): when a shop ends its contract,
-- Suzue pays Amano's job to disable the shop's QR割引発券機 in the parking system and does not bill the shop.
-- 約款 Art. 31 item 3 is removed. This removes what 20261209000400_termination.sql added only for that cost:
-- the job-cost functions and the columns termination_job_yen / termination_job_invoice.
-- The disable email to Amano on the end date, the 解約 status and the Btn. ID end date stay as they are.

begin;

-- Stop if a job cost was already typed or put on an invoice (both were empty on 2026-12-09)
do $$
begin
  if exists (select 1 from public.partners where termination_job_yen is not null or termination_job_invoice is not null) then
    raise exception 'a job cost is recorded on a partner: check it before removing the columns';
  end if;
end $$;

create or replace function public.schedule_termination(p_partner uuid, p_notice date, p_end date, p_by text, p_note text)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_notice is null or p_end is null or p_by not in ('shop', 'suzue') then raise exception 'notice date, end date and who asked are required'; end if;
  if p_end < p_notice then raise exception 'the end date cannot be before the notice date'; end if;
  update public.partners
     set termination_notice_on = p_notice, termination_on = p_end, termination_by = p_by, termination_note = nullif(trim(p_note), '')
   where id = p_partner and status in ('approved', 'active') and amano_disable_mailed_at is null;
  if not found then raise exception 'shop not approved or in service, or Amano was already emailed'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'schedule_termination', 'partner', p_partner::text, jsonb_build_object('notice', p_notice, 'end', p_end, 'by', p_by, 'note', p_note));
end;
$function$;

create or replace function public.cancel_termination(p_partner uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.partners
     set termination_notice_on = null, termination_on = null, termination_by = null, termination_note = null
   where id = p_partner and termination_on is not null and amano_disable_mailed_at is null and status in ('approved', 'active');
  if not found then raise exception 'no termination to cancel, or Amano was already emailed'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'cancel_termination', 'partner', p_partner::text, '{}'::jsonb);
end;
$function$;

drop function if exists public.set_termination_job(uuid, integer, date, date);
drop function if exists public.apply_termination_jobs(date, date);
drop function if exists private.apply_termination_job(uuid, date, date);

alter table public.partners
  drop column if exists termination_job_invoice,
  drop column if exists termination_job_yen;

commit;
