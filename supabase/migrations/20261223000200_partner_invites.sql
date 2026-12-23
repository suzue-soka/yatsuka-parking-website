-- Shop invitation link valid for 7 days (owner, 2026-12-23 "+++").
-- Supabase's own email links last as long as the project's email OTP expiry (600 s here, 86,400 s at most), and
-- ROOP's invitation had expired when it was opened 3 hours later. The site now sends its own link: a random token,
-- stored only as its sha256 hash, valid for 7 days and used once. Opening the link only shows a button (a mail
-- scanner that opens it does not use it up); pressing the button makes a fresh Supabase link on the server and
-- signs the shop in to set its password. A new invitation for the same account replaces the older ones.
-- Read and written only by the server with the service role: no grant to anon or authenticated.

create table if not exists public.partner_invites (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  token_hash text not null unique,
  user_id uuid not null references auth.users (id) on delete cascade,
  partner_id uuid not null references public.partners (id) on delete cascade,
  lang text,
  expires_at timestamptz not null,
  used_at timestamptz,
  replaced_at timestamptz
);
create index if not exists partner_invites_user on public.partner_invites (user_id);
alter table public.partner_invites enable row level security;
revoke all on public.partner_invites from anon, authenticated;
