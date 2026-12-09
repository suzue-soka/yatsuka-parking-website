-- Application review with re-submission (owner, 2026-12-09):
-- Suzue may phone the shop and correct its application in admin; the shop then receives the changes by email
-- with a personal link to its own application form (changes highlighted, button 「再申請する」). Without a
-- re-submission within 15 weekdays the application is rejected automatically: the proof document and the
-- logo are deleted, the row stays as 却下 (rejected).

begin;

alter table public.partners
  add column if not exists revision jsonb,              -- Suzue's corrected application, shown on the re-submission form
  add column if not exists resubmit_token_hash text,    -- sha256 of the link's token; cleared once used or expired
  add column if not exists resubmit_until date,         -- last day the link works (15 weekdays after the request)
  add column if not exists resubmitted_at timestamptz;  -- last re-submission by the shop

-- The simulator entries as saved at the application (hours by period, customer types, machines), so the
-- re-submission form and Suzue's correction open with the same settings
alter table public.machine_requests add column if not exists sim_state jsonb;

-- Phone calls with the applicant during the review: date, who answered, what was agreed
create table if not exists public.application_calls (
  id bigserial primary key,
  partner_id uuid not null references public.partners(id) on delete cascade,
  called_on date not null,
  person text,
  note text not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.application_calls enable row level security;
drop policy if exists application_calls_admin on public.application_calls;
create policy application_calls_admin on public.application_calls for select to authenticated using (private.is_admin());

create or replace function public.add_application_call(p_partner uuid, p_on date, p_person text, p_note text)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if nullif(trim(p_note), '') is null then raise exception 'note required'; end if;
  if p_on is null or p_on > (now() at time zone 'Asia/Tokyo')::date then raise exception 'the date cannot be in the future'; end if;
  insert into public.application_calls (partner_id, called_on, person, note, created_by)
  values (p_partner, p_on, nullif(trim(p_person), ''), trim(p_note), auth.uid());
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'add_application_call', 'partner', p_partner::text, jsonb_build_object('on', p_on, 'person', p_person, 'note', trim(p_note)));
end;
$function$;
revoke all on function public.add_application_call(uuid, date, text, text) from public, anon;
grant execute on function public.add_application_call(uuid, date, text, text) to authenticated, service_role;

-- Suzue's correction and the request to re-submit; replaces the email asking the shop to reply (2026-12-07)
create or replace function public.request_application_resubmission(p_partner uuid, p_note text, p_revision jsonb, p_token_hash text, p_until date)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_token_hash is null or p_until is null then raise exception 'link missing'; end if;
  if nullif(trim(p_note), '') is null and coalesce(jsonb_array_length(p_revision->'changed'), 0) = 0 and coalesce((p_revision->>'needDoc')::boolean, false) = false then
    raise exception 'nothing to send: write a message or change the application';
  end if;
  update public.partners
     set changes_requested_at = now(), changes_note = nullif(trim(p_note), ''), revision = p_revision,
         resubmit_token_hash = p_token_hash, resubmit_until = p_until, reviewed_by = auth.uid()
   where id = p_partner and status = 'applied';
  if not found then raise exception 'application not found or already reviewed'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'request_application_resubmission', 'partner', p_partner::text,
          jsonb_build_object('note', nullif(trim(p_note), ''), 'changed', p_revision->'changed', 'need_doc', p_revision->'needDoc', 'until', p_until));
end;
$function$;
revoke all on function public.request_application_resubmission(uuid, text, jsonb, text, date) from public, anon;
grant execute on function public.request_application_resubmission(uuid, text, jsonb, text, date) to authenticated, service_role;

commit;
