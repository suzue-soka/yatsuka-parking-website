-- Which version of the partner 約款 the applicant agreed to (関先生 FAX 2026-12-17).
-- Saved with terms_agreed_at by the application form; the version is PARTNER_TERMS.version
-- in lib/content/partner-terms.js.
alter table public.partners add column if not exists terms_version text;
