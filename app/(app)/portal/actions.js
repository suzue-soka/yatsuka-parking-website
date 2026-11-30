'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { machineItems } from '@/lib/machine-items';
import { requirePartner } from '@/lib/portal-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { discountType } from '@/lib/program-data';

const s = (fd, k, max = 300) => String(fd.get(k) ?? '').trim().slice(0, max);
const go = (path, params) => redirect(`${path}?${new URLSearchParams(params)}`);

export async function saveContact(fd) {
  const { supabase } = await requirePartner('/portal/company');
  const { error } = await supabase.rpc('update_my_contact', {
    p: {
      contact_name: s(fd, 'contact_name', 200),
      phone: s(fd, 'phone', 30),
      email: s(fd, 'email', 200),
      website: s(fd, 'website', 300),
      hours: s(fd, 'hours', 200),
      holidays: s(fd, 'holidays', 200),
      permission_a: fd.get('permission_a') === 'on',
      permission_b: fd.get('permission_b') === 'on',
    },
  });
  revalidatePath('/portal/company');
  go('/portal/company', error ? { err: error.message } : { ok: 'saved' });
}

const BILLING_FIELDS = ['name', 'name_kana', 'representative', 'address', 'billing_name', 'billing_address'];

export async function requestChange(fd) {
  const { supabase, partner } = await requirePartner('/portal/company');
  const changes = Object.fromEntries(BILLING_FIELDS.map((k) => [k, s(fd, k, 300)]).filter(([k, v]) => v && v !== partner?.[k]));
  if (!Object.keys(changes).length) go('/portal/company', { err: '—' });
  const { error } = await supabase.from('change_requests').insert({ partner_id: partner.id, changes });
  revalidatePath('/portal/company');
  go('/portal/company', error ? { err: error.message } : { ok: 'sent' });
}

// Ask for extra machines (1–5, each with 1–2 discount values). After the admin approves, the details go to
// Amano and the shop orders from Amano directly (owner, 2026-11-30); the site issues no machine invoice.
// A shop can ask again after an earlier request was approved; the new machine uses the same store ID (owner,
// 2026-11-30). The database function request_more_machines still refuses that, so the same checks are made here
// and the row is written with the service key: one request under review at a time, no unpaid machine order.
export async function requestMachines(fd) {
  const { supabase, claims, partner } = await requirePartner('/portal/billing');
  const items = machineItems(fd);
  const fail = (err) => go('/portal/billing', { err });
  if (!partner || !['approved', 'preparing', 'shipped', 'active'].includes(partner.status)) fail('machines cannot be requested now');
  if (items.some((m) => m.discounts.length < 1 || m.discounts.some((c) => !discountType(c)))) fail('choose 1 or 2 discount values for each machine');
  const [{ data: pending }, { data: unpaid }] = await Promise.all([
    supabase.from('machine_requests').select('id').eq('status', 'pending').limit(1),
    supabase.from('invoices').select('id').eq('kind', 'equipment').eq('status', 'published').limit(1),
  ]);
  if (pending?.length) fail('there is already a machine request under review');
  if (unpaid?.length) fail('there is already an unpaid machine order');
  const admin = createAdminClient();
  const { data: row, error } = await admin.from('machine_requests').insert({ partner_id: partner.id, kind: 'additional', items }).select('id').single();
  if (!error) await admin.from('audit_log').insert({ actor: claims.sub, action: 'request_machines', entity: 'machine_request', entity_id: String(row.id), detail: { items } });
  revalidatePath('/portal');
  go('/portal/billing', error ? { err: error.message } : { ok: 'requested' });
}

// Withdraw a request that has not been ordered yet.
export async function withdrawRequest(fd) {
  const { supabase } = await requirePartner('/portal/billing');
  const { error } = await supabase.rpc('withdraw_machine_request', { p_id: Number(fd.get('request')) || 0 });
  revalidatePath('/portal');
  go('/portal/billing', error ? { err: error.message } : { ok: 'withdrawn' });
}

// Cancel an unpaid machine order (the partner's own). Paid orders are final.
export async function cancelMyOrder(fd) {
  const { supabase, O } = await requirePartner('/portal/billing');
  const { error } = await supabase.rpc('cancel_my_machine_order', { p_invoice: s(fd, 'invoice', 40) });
  revalidatePath('/portal');
  // The page may have been opened before 鈴江 confirmed the payment: explain instead of showing the database message.
  const paid = error && /only unpaid/.test(error.message);
  go('/portal/billing', error ? { err: paid ? O.billing.alreadyPaid : error.message } : { ok: 'orderCancelled' });
}

export async function sendInquiry(fd) {
  const { supabase, partner } = await requirePartner('/portal/inquiries');
  const subject = s(fd, 'subject', 200);
  const body = s(fd, 'body', 5000);
  if (!subject || !body) go('/portal/inquiries', { err: '—' });
  const { error } = await supabase.from('inquiries').insert({ partner_id: partner.id, subject, body });
  revalidatePath('/portal/inquiries');
  go('/portal/inquiries', error ? { err: error.message } : { ok: 'sent' });
}

// 約款 第16条: the partner reports a repair or replacement done by the maker.
export async function reportMachineService(fd) {
  const { supabase } = await requirePartner('/portal/guide');
  const { error } = await supabase.rpc('report_machine_service', {
    p_machine: Number(s(fd, 'machine', 20)),
    p_kind: s(fd, 'kind', 20),
    p_on: s(fd, 'on', 10) || null,
    p_new_serial: s(fd, 'new_serial', 60),
    p_note: s(fd, 'note', 2000),
  });
  revalidatePath('/portal/guide');
  go('/portal/guide', error ? { err: error.message } : { ok: 'reported' });
}
