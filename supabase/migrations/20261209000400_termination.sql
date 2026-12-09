-- Termination of a partner contract (owner, 2026-12-09):
-- 1. Admin records the notice date, the end date (termination date) and who asked for it (the shop or Suzue).
-- 2. On the end date the daily job emails Amano to disable the use of the shop's QR割引発券機 in the parking
--    system (amano_mails, kind 'disable').
-- 3. Discounts until Amano has disabled the machine are invoiced as usual.
-- 4. After Amano has disabled it, admin sets 解約 (terminated) with the day it was disabled: the Btn. IDs end
--    that day (store_numbers.valid_to = next day), and any later use of them is shown to admin.
-- 5. When the shop gave notice, Suzue pays Amano's job and adds it to the shop's last usage invoice
--    (約款 Art. 31 item 3): admin types the amount from Amano's bill; the last invoice waits for it.

begin;

alter table public.partners
  add column if not exists termination_notice_on date,      -- day the notice was received
  add column if not exists termination_on date,             -- end date; Amano is emailed that day
  add column if not exists termination_by text check (termination_by in ('shop', 'suzue')),
  add column if not exists termination_note text,
  add column if not exists amano_disable_mailed_at timestamptz,
  add column if not exists disabled_on date,                -- day Amano disabled the machine
  add column if not exists terminated_at timestamptz,
  add column if not exists termination_job_yen integer check (termination_job_yen is null or termination_job_yen > 0),
  add column if not exists termination_job_invoice uuid;

alter table public.amano_mails add column if not exists kind text not null default 'order';
alter table public.amano_mails drop constraint if exists amano_mails_kind_check;
alter table public.amano_mails add constraint amano_mails_kind_check check (kind in ('order', 'disable'));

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
     set termination_notice_on = p_notice, termination_on = p_end, termination_by = p_by, termination_note = nullif(trim(p_note), ''),
         termination_job_yen = case when p_by = 'shop' then termination_job_yen end
   where id = p_partner and status in ('approved', 'active') and amano_disable_mailed_at is null;
  if not found then raise exception 'shop not approved or in service, or Amano was already emailed'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'schedule_termination', 'partner', p_partner::text, jsonb_build_object('notice', p_notice, 'end', p_end, 'by', p_by, 'note', p_note));
end;
$function$;
revoke all on function public.schedule_termination(uuid, date, date, text, text) from public, anon;
grant execute on function public.schedule_termination(uuid, date, date, text, text) to authenticated, service_role;

create or replace function public.cancel_termination(p_partner uuid)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  update public.partners
     set termination_notice_on = null, termination_on = null, termination_by = null, termination_note = null, termination_job_yen = null
   where id = p_partner and termination_on is not null and amano_disable_mailed_at is null and status in ('approved', 'active');
  if not found then raise exception 'no termination to cancel, or Amano was already emailed'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'cancel_termination', 'partner', p_partner::text, '{}'::jsonb);
end;
$function$;
revoke all on function public.cancel_termination(uuid) from public, anon;
grant execute on function public.cancel_termination(uuid) to authenticated, service_role;

-- The job cost goes on the shop's monthly invoice of the month the machine was disabled, once that month's
-- drafts exist: added to its draft, or a draft with only this line when the shop had no usage that month.
create or replace function private.apply_termination_job(p_partner uuid, p_issued date, p_due date)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  p record; v_month date; inv record; v_id uuid; v_base int;
  v_desc constant text := 'QR割引発券機の利用無効化作業費';
begin
  select * into p from public.partners where id = p_partner for update;
  if p.termination_job_yen is null or p.termination_job_invoice is not null then return 'nothing'; end if;
  if p.status <> 'terminated' or p.disabled_on is null then return 'wait'; end if;
  v_month := date_trunc('month', p.disabled_on)::date;
  if not exists (select 1 from public.billing_runs where month = v_month) then return 'wait'; end if;
  select * into inv from public.invoices
   where partner_id = p_partner and kind = 'monthly' and period_month = v_month and status <> 'cancelled';
  if found and inv.status <> 'draft' then return 'published'; end if;
  if found then
    v_id := inv.id;
    v_base := inv.total_yen - coalesce(inv.adjust_yen, 0);   -- taxable part (carried amounts are outside tax)
    insert into public.invoice_lines (invoice_id, description, quantity, unit_yen, amount_yen)
    values (v_id, v_desc, 1, p.termination_job_yen, p.termination_job_yen);
    update public.invoices
       set total_yen = total_yen + p.termination_job_yen,
           tax_yen = floor((v_base + p.termination_job_yen) * 10 / 110.0)::int
     where id = v_id;
  else
    insert into public.invoices (invoice_no, partner_id, kind, period_month, status, validation_count, gross_yen,
                                 volume_rate, total_yen, tax_yen, issued_on, due_on)
    values ('DRAFT-' || replace(gen_random_uuid()::text, '-', ''), p_partner, 'monthly', v_month, 'draft', 0, 0,
            0, p.termination_job_yen, floor(p.termination_job_yen * 10 / 110.0)::int, p_issued, p_due)
    returning id into v_id;
    insert into public.invoice_lines (invoice_id, description, quantity, unit_yen, amount_yen)
    values (v_id, v_desc, 1, p.termination_job_yen, p.termination_job_yen);
  end if;
  update public.partners set termination_job_invoice = v_id where id = p_partner;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'apply_termination_job', 'partner', p_partner::text, jsonb_build_object('invoice', v_id, 'yen', p.termination_job_yen, 'month', v_month));
  return 'applied';
end;
$function$;
revoke all on function private.apply_termination_job(uuid, date, date) from public, anon, authenticated;

-- Every shop whose job cost is waiting: called after the monthly drafts are created and after admin actions.
create or replace function public.apply_termination_jobs(p_issued date, p_due date)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare r record; v_n int := 0;
begin
  if not private.admin_or_service() then raise exception 'admin only'; end if;
  for r in select id from public.partners where termination_job_yen is not null and termination_job_invoice is null and status = 'terminated' loop
    if private.apply_termination_job(r.id, p_issued, p_due) = 'applied' then v_n := v_n + 1; end if;
  end loop;
  return v_n;
end;
$function$;
revoke all on function public.apply_termination_jobs(date, date) from public, anon;
grant execute on function public.apply_termination_jobs(date, date) to authenticated, service_role;

create or replace function public.set_termination_job(p_partner uuid, p_yen integer, p_issued date, p_due date)
 returns text
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_yen is null or p_yen <= 0 then raise exception 'amount required'; end if;
  update public.partners set termination_job_yen = p_yen
   where id = p_partner and termination_by = 'shop' and termination_job_invoice is null;
  if not found then raise exception 'no termination by the shop, or the job cost is already on an invoice'; end if;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'set_termination_job', 'partner', p_partner::text, jsonb_build_object('yen', p_yen));
  return private.apply_termination_job(p_partner, p_issued, p_due);
end;
$function$;
revoke all on function public.set_termination_job(uuid, integer, date, date) from public, anon;
grant execute on function public.set_termination_job(uuid, integer, date, date) to authenticated, service_role;

-- After Amano has disabled the machine: 解約 (terminated); the Btn. IDs end on the day after it was disabled.
create or replace function public.terminate_partner(p_partner uuid, p_disabled_on date)
 returns void
 language plpgsql
 security definer
 set search_path to ''
as $function$
begin
  if not private.is_admin() then raise exception 'admin only'; end if;
  if p_disabled_on is null or p_disabled_on > (now() at time zone 'Asia/Tokyo')::date then raise exception 'the day cannot be in the future'; end if;
  update public.partners
     set status = 'terminated', disabled_on = p_disabled_on, terminated_at = now()
   where id = p_partner and status in ('approved', 'active') and amano_disable_mailed_at is not null and p_disabled_on >= termination_on;
  if not found then raise exception 'Amano was not emailed yet, or the day is before the end date'; end if;
  update public.store_numbers set valid_to = p_disabled_on + 1
   where partner_id = p_partner and (valid_to is null or valid_to > p_disabled_on + 1);
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'terminate_partner', 'partner', p_partner::text, jsonb_build_object('disabled_on', p_disabled_on));
end;
$function$;
revoke all on function public.terminate_partner(uuid, date) from public, anon;
grant execute on function public.terminate_partner(uuid, date) to authenticated, service_role;

-- Use of a terminated shop's Btn. IDs after the day Amano disabled them.
create or replace function public.terminated_usage()
 returns table(partner_id uuid, store_no integer, times integer, first_at date, last_at date)
 language sql
 stable security definer
 set search_path to ''
as $function$
  select p.id, sn.store_no, count(*)::int, min((v.paid_at at time zone 'Asia/Tokyo')::date), max((v.paid_at at time zone 'Asia/Tokyo')::date)
    from public.partners p
    join public.store_numbers sn on sn.partner_id = p.id and sn.valid_to is not null
    join public.validations v on v.store_no = sn.store_no and (v.paid_at at time zone 'Asia/Tokyo')::date >= sn.valid_to
   where p.status = 'terminated' and p.disabled_on is not null and sn.valid_to = p.disabled_on + 1
     and not exists (select 1 from public.store_numbers later where later.store_no = sn.store_no and later.partner_id <> p.id
                      and later.valid_from <= (v.paid_at at time zone 'Asia/Tokyo')::date)
     and ((select private.is_admin()) or coalesce((select auth.role()), '') = 'service_role')
   group by p.id, sn.store_no;
$function$;
revoke all on function public.terminated_usage() from public, anon;
grant execute on function public.terminated_usage() to authenticated, service_role;

commit;
