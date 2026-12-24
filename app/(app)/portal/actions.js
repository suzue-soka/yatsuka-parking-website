'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { machineItems } from '@/lib/machine-items';
import { valueItems, simTypes } from '@/lib/value-items';
import { validChangeStart } from '@/lib/change-request';
import { requirePartner } from '@/lib/portal-guard';
import { normalizePostcode, postcodeDigits, billingPostcode } from '@/lib/postcode';
import { createAdminClient } from '@/lib/supabase/admin';
import { discountType } from '@/lib/program-data';
import { randomUUID } from 'node:crypto';
import { sendMail, ownAddress, mailConfigured } from '@/lib/mail';
import { machineRequestNotice } from '@/lib/content/mail';
import { SITE } from '@/lib/site';
import { LOGO_BUCKET, LOGO_MAX_BYTES, sniffLogo, revalidateHome } from '@/lib/partner-logos';

const s = (fd, k, max = 300) => String(fd.get(k) ?? '').trim().slice(0, max);
const go = (path, params) => redirect(`${path}?${new URLSearchParams(params)}`);

export async function saveContact(fd) {
  const { supabase } = await requirePartner('/portal/company');
  const { error } = await supabase.rpc('update_my_contact', {
    p: {
      contact_name: s(fd, 'contact_name', 200),
      phone: s(fd, 'phone', 30),
      email: s(fd, 'email', 200),
      // Invoices to another address (Jose 2026-12-22): empty when the box is unticked, so the contact email is used
      invoice_email: fd.get('invoice_other') === 'on' ? s(fd, 'invoice_email', 200) : '',
      website: s(fd, 'website', 300),
      hours: s(fd, 'hours', 200),
      holidays: s(fd, 'holidays', 200),
      permission_a: fd.get('permission_a') === 'on',
    },
  });
  revalidatePath('/portal/company');
  // Ticking or unticking website listing shows or hides the store in the home page logo box at once.
  revalidateHome();
  go('/portal/company', error ? { err: error.message } : { ok: 'saved' });
}

const BILLING_FIELDS = ['name', 'name_kana', 'representative', 'postal_code', 'address', 'billing_name', 'billing_postal_code', 'billing_address'];

export async function requestChange(fd) {
  const { supabase, partner } = await requirePartner('/portal/company');
  // The postcode is saved as 340-0022; one that is not 7 digits is refused (owner, 2026-12-22)
  const postal = s(fd, 'postal_code', 10);
  if (postal && !postcodeDigits(postal)) go('/portal/company', { err: 'postal' });
  // The billing address has its own postcode (owner, 2026-12-24 JST); compared with the one invoices print
  // (billingPostcode, Claude's fallback rule)
  const billingPostal = s(fd, 'billing_postal_code', 10);
  if (billingPostal && !postcodeDigits(billingPostal)) go('/portal/company', { err: 'postal' });
  const value = (k) => (k === 'postal_code' ? normalizePostcode(postal) || '' : k === 'billing_postal_code' ? normalizePostcode(billingPostal) || '' : s(fd, k, 300));
  const now = { ...partner, billing_postal_code: billingPostcode(partner) };
  const changes = Object.fromEntries(BILLING_FIELDS.map((k) => [k, value(k)]).filter(([k, v]) => v && v !== now?.[k]));
  // Signs inside the car park: a request Suzue confirms, no longer a direct switch (owner, 2026-12-15)
  const sign = fd.get('permission_b') === 'on';
  if (sign !== Boolean(partner?.permission_b)) changes.permission_b = sign;
  if (!Object.keys(changes).length) go('/portal/company', { err: 'nothing changed' });
  const { error } = await supabase.from('change_requests').insert({ partner_id: partner.id, changes });
  revalidatePath('/portal/company');
  go('/portal/company', error ? { err: error.message } : { ok: 'sent' });
}

// Ask for extra machines (1–5, each with 1–2 discount values). After the admin approves, the details go to
// Amano and the shop orders from Amano directly (owner, 2026-11-30); the site issues no machine invoice.
// A shop can ask again after an earlier request was approved; the new machine uses the same store ID (owner,
// 2026-11-30). The database function request_more_machines still refuses that, so the same checks are made here
// and the row is written with the service key: one request under review at a time.
export async function requestMachines(fd) {
  const { supabase, claims, partner } = await requirePartner('/portal/billing');
  const fail = (err) => go('/portal/billing', { err });
  if (!partner || !['approved', 'active'].includes(partner.status)) fail('machines cannot be requested now');
  // A shop with opening hours on record sends validation values in yen (v_<machine>_<button>), checked
  // against its own hours; the others send the older discount codes (owner, 2026-12-06).
  const withHours = { get: (k) => (k === 'open_time' ? partner.open_time : k === 'close_time' ? partner.close_time : fd.get(k)) };
  const picked = fd.get('v_0_0') !== null ? valueItems(withHours) : null;
  const items = picked ? picked.items : machineItems(fd);
  if (fd.get('v_0_0') !== null && !picked) fail('choose 1 or 2 values for each machine');
  if (!picked && items.some((m) => m.discounts.length < 1 || m.discounts.some((c) => !discountType(c)))) fail('choose 1 or 2 discount values for each machine');
  const { data: pending } = await supabase.from('machine_requests').select('id').eq('status', 'pending').limit(1);
  if (pending?.length) fail('there is already a machine request under review');
  const admin = createAdminClient();
  const { data: row, error } = await admin.from('machine_requests').insert({ partner_id: partner.id, kind: 'additional', items }).select('id').single();
  if (!error) await admin.from('audit_log').insert({ actor: claims.sub, action: 'request_machines', entity: 'machine_request', entity_id: String(row.id), detail: { items } });
  // Notice to 鈴江's mailbox (owner, 2026-12-09); the request is saved even if the email fails.
  if (!error && mailConfigured()) {
    try {
      await sendMail({ to: ownAddress(), ...machineRequestNotice({ name: partner.name, code: partner.partner_code, items, url: `${SITE.url}/admin/partners/${partner.id}` }) });
    } catch (e) {
      console.error('machine request notice not sent', e);
    }
  }
  revalidatePath('/portal');
  go('/portal/billing', error ? { err: error.message } : { ok: 'requested' });
}

// Settings change with the simulator (owner, 2026-12-06): the whole set of machines and buttons, with the
// opening hours and the wished start date. Same checks as a request for extra machines: one request under
// review at a time. On approval the new settings go to Amano (admin: decideMachineRequest).
export async function requestSettingsChange(fd) {
  const { supabase, claims, partner } = await requirePartner('/portal/settings');
  const fail = (err) => go('/portal/settings', { err });
  if (!partner || !['approved', 'active'].includes(partner.status)) fail('settings cannot be changed now');
  const picked = valueItems(fd);
  if (!picked) fail('save the settings in the simulator first');
  const start = s(fd, 'start_on', 10);
  if (!validChangeStart(start)) fail('choose a start date from today on');
  // One machine only (owner, 2026-12-06): the shop names it; otherwise the request covers every machine
  const one = s(fd, 'scope', 10) === 'one';
  const target = one ? s(fd, 'target', 200) : null;
  if (one && !target) fail('name the machine to change');
  if (one && picked.items.length !== 1) fail('a request for one machine holds one machine');
  const { data: pending } = await supabase.from('machine_requests').select('id').eq('status', 'pending').limit(1);
  if (pending?.length) fail('there is already a machine request under review');
  const admin = createAdminClient();
  const row = { partner_id: partner.id, kind: 'change', items: picked.items, open_time: picked.open, close_time: picked.close, start_on: start, target };
  // The customer types ride along for the next change (column sim_types; the request is still saved without it)
  let { data, error } = await admin.from('machine_requests').insert({ ...row, sim_types: simTypes(fd) }).select('id').single();
  if (error) ({ data, error } = await admin.from('machine_requests').insert(row).select('id').single());
  if (!error) await admin.from('audit_log').insert({ actor: claims.sub, action: 'request_settings_change', entity: 'machine_request', entity_id: String(data.id), detail: row });
  revalidatePath('/portal');
  go(error ? '/portal/settings' : '/portal/billing', error ? { err: error.message } : { ok: 'changeRequested' });
}

// Withdraw a request that has not been ordered yet.
export async function withdrawRequest(fd) {
  const { supabase } = await requirePartner('/portal/billing');
  const { error } = await supabase.rpc('withdraw_machine_request', { p_id: Number(fd.get('request')) || 0 });
  revalidatePath('/portal');
  go('/portal/billing', error ? { err: error.message } : { ok: 'withdrawn' });
}

export async function sendInquiry(fd) {
  const { supabase, partner } = await requirePartner('/portal/inquiries');
  const subject = s(fd, 'subject', 200);
  const body = s(fd, 'body', 5000);
  if (!subject || !body) go('/portal/inquiries', { err: 'subject and message are required' });
  const { error } = await supabase.from('inquiries').insert({ partner_id: partner.id, subject, body });
  revalidatePath('/portal/inquiries');
  go('/portal/inquiries', error ? { err: error.message } : { ok: 'sent' });
}

// Logo for the home page logo box (owner, 2026-12-04). It waits for Suzue's approval; the logo already
// approved stays on the home page until then.
export async function uploadLogo(fd) {
  const { partner } = await requirePartner('/portal/company');
  if (!partner) go('/portal/company', { err: 'not a partner' });
  const file = fd.get('logo');
  if (!file || typeof file === 'string' || !file.size) go('/portal/company', { logoErr: 'empty' });
  if (file.size > LOGO_MAX_BYTES) go('/portal/company', { logoErr: 'size' });
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffLogo(bytes);
  if (!kind) go('/portal/company', { logoErr: 'type' });
  const admin = createAdminClient();
  const path = `pending/${partner.id}/${randomUUID()}.${kind.ext}`;
  const { error: upErr } = await admin.storage.from(LOGO_BUCKET).upload(path, bytes, { contentType: kind.type, upsert: false });
  if (upErr) go('/portal/company', { err: upErr.message.slice(0, 200) });
  const { error } = await admin
    .from('partners')
    .update({ logo_pending_path: path, logo_uploaded_at: new Date().toISOString() })
    .eq('id', partner.id);
  if (error) {
    await admin.storage.from(LOGO_BUCKET).remove([path]);
    go('/portal/company', { err: error.message.slice(0, 200) });
  }
  // An earlier logo that was still waiting is replaced.
  if (partner.logo_pending_path) await admin.storage.from(LOGO_BUCKET).remove([partner.logo_pending_path]);
  revalidatePath('/portal/company');
  revalidatePath(`/admin/partners/${partner.id}`);
  // Back at the logo box, where the message shows (owner, 2026-12-06: on a phone it was out of view at the top)
  redirect('/portal/company?ok=logoSent#logo');
}

/** The shop opened the bell: everything up to now counts as read (owner, 2026-12-10). */
export async function markNoticesSeen() {
  const { supabase, partner } = await requirePartner('/portal');
  if (!partner) return;
  await supabase.rpc('mark_notices_seen');
}
