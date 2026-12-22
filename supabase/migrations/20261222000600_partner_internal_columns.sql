-- The shop cannot read the internal columns of its own partners row (Jose 2026-12-22, "Adelante").
-- partners had a table-wide SELECT grant to authenticated (RLS: own row or admin), so a shop could read every column,
-- review notes included. The grant now lists the columns; the internal ones below are read only by the service role
-- (admin pages read them with createAdminClient after requireAdmin). Same list as lib/partner-columns.js.
-- Not granted: reviewed_by, review_note, changes_note, revision, resubmit_token_hash, resubmit_until, resubmitted_at,
-- changes_requested_at, form_token, termination_note, termination_by, amano_disable_mailed_at, doc_path,
-- personal_data_erased_at, usage_check_from, rejected_at.
revoke select on public.partners from authenticated;
grant select (id, partner_code, name, name_kana, category, representative, contact_name, email, phone, address, billing_name, billing_address, status, permission_a, permission_b, hours, holidays, website, logo_path, created_at, approved_at, active_from, expected_usage, requested_discounts, doc_kind, terms_agreed_at, privacy_agreed_at, antisocial_declared_at, applied_lang, planned_stores, open_time, close_time, logo_pending_path, logo_uploaded_at, logo_approved_at, public_phone, sign_sheet, reg_number, termination_notice_on, termination_on, disabled_on, terminated_at, ticket_name, terms_version, invoice_email) on public.partners to authenticated;
