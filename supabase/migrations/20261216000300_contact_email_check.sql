-- Security audit finding 29 (Jose 2026-12-16): the shop's contact email reached the invoice email job with no
-- length limit (a very long value can stall nodemailer's address parser). The database now refuses a contact
-- email longer than 254 characters or not shaped like an address (same check as the application form,
-- lib/application-form.js). nodemailer itself is upgraded to 10.x in the same PR.
-- Copied from the database (pg_get_functiondef, 2026-12-16); only the two lines marked "audit" are new.
create or replace function public.update_my_contact(p jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_partner uuid := private.my_partner_id();
begin
  if v_partner is null then raise exception 'not a partner'; end if;
  if nullif(trim(p->>'email'), '') is not null and (char_length(trim(p->>'email')) > 254 -- audit
     or trim(p->>'email') !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') then raise exception 'invalid email'; end if; -- audit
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
$$;
