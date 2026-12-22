-- Invoices to another email address (Jose 2026-12-22): optional, chosen with a check box in the application
-- form (/partners) and on the shop's company page (/portal/company). Null = invoices go to the contact email.
-- When set, invoice emails (monthly, shortfall) and overdue reminders go to this address only.
alter table public.partners add column if not exists invoice_email text;
alter table public.partners drop constraint if exists partners_invoice_email_check;
alter table public.partners add constraint partners_invoice_email_check check (
  invoice_email is null or (char_length(invoice_email) <= 254 and invoice_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);

-- Copied from the database (pg_get_functiondef, 2026-12-22); only the lines marked "invoice email" are new.
create or replace function public.update_my_contact(p jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_partner uuid := private.my_partner_id();
begin
  if v_partner is null then raise exception 'not a partner'; end if;
  if nullif(trim(p->>'email'), '') is not null and (char_length(trim(p->>'email')) > 254 -- audit
     or trim(p->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'invalid email'; end if; -- audit
  if nullif(trim(p->>'invoice_email'), '') is not null and (char_length(trim(p->>'invoice_email')) > 254 -- invoice email
     or trim(p->>'invoice_email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'invalid email'; end if; -- invoice email
  update public.partners set
    contact_name = coalesce(nullif(trim(p->>'contact_name'), ''), contact_name),
    phone        = coalesce(nullif(trim(p->>'phone'), ''), phone),
    email        = coalesce(nullif(trim(p->>'email'), ''), email),
    invoice_email = case when p ? 'invoice_email' then lower(nullif(trim(p->>'invoice_email'), '')) else invoice_email end, -- invoice email
    website      = case when p ? 'website' then nullif(trim(p->>'website'), '') else website end,
    hours        = case when p ? 'hours' then nullif(trim(p->>'hours'), '') else hours end,
    holidays     = case when p ? 'holidays' then nullif(trim(p->>'holidays'), '') else holidays end,
    permission_a = coalesce((p->>'permission_a')::boolean, permission_a)
  where id = v_partner;
  insert into public.audit_log (actor, action, entity, entity_id, detail)
  values (auth.uid(), 'update_contact', 'partner', v_partner::text, p);
end;
$$;

-- Company's registered address from the National Tax Agency check (Jose 2026-12-22), kept for reference, read only,
-- with the time of the check. Admin only (Jose: not on the shop's own page): its own table, which a shop's login
-- cannot read (partners is readable by the shop for its own row, every column). Written by the server whenever a
-- check finds the applicant (application, re-submission, 再確認); a later check that finds nothing does not erase it.
-- Approval does not touch it.
create table if not exists public.partner_registered_address (
  partner_id uuid primary key references public.partners (id) on delete cascade,
  address    text not null,
  checked_at timestamptz not null
);
alter table public.partner_registered_address enable row level security;
revoke all on public.partner_registered_address from anon, authenticated;
grant select on public.partner_registered_address to authenticated;
drop policy if exists partner_registered_address_admin on public.partner_registered_address;
create policy partner_registered_address_admin on public.partner_registered_address
  for select to authenticated using ((select private.is_admin()));
-- From the checks already stored (e.g. the application waiting for review)
insert into public.partner_registered_address (partner_id, address, checked_at)
select id, registry_check->'official'->>'address', (registry_check->>'at')::timestamptz
  from public.partners
 where registry_check->>'status' = 'found'
   and nullif(registry_check->'official'->>'address', '') is not null
on conflict (partner_id) do nothing;
