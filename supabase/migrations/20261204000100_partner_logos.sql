-- Partner logos in the home page logo box (owner, 2026-12-04).
-- A store uploads its logo in the portal (店舗情報); Suzue approves it in admin before it shows.
-- The home page shows stores that are active (QR割引発券機 delivered) and consent to website listing
-- (permission_a), oldest approval first. A store without an approved logo shows as its name.

-- partners.logo_path (already in the table) = the approved logo, the one the home page shows.
alter table public.partners
  add column if not exists logo_pending_path text,       -- uploaded by the store, waiting for Suzue
  add column if not exists logo_uploaded_at timestamptz,
  add column if not exists logo_approved_at timestamptz;

-- Public bucket: the home page shows the files by URL. Only the server (secret key) writes;
-- waiting logos sit under pending/ with a random file name.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('partner-logos', 'partner-logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- What the home page may know about listed stores: name and approved logo only.
create or replace function public.listed_partners()
returns table (name text, logo_path text)
language sql stable security definer set search_path = ''
as $$
  select p.name, p.logo_path
  from public.partners p
  where p.status = 'active' and p.permission_a
  order by p.approved_at nulls last, p.created_at;
$$;
revoke all on function public.listed_partners() from public;
grant execute on function public.listed_partners() to anon, authenticated;
