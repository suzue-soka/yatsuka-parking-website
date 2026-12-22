'use server';

import { redirect } from 'next/navigation';
import { normalizePostcode } from '@/lib/postcode';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { jstToday } from '@/lib/dates';
import { balanceDueDate } from '@/lib/holidays';
import { freeLines } from '@/lib/driver-invoice';
import { bankLabel } from '@/lib/bank-accounts';

const back = (params) => redirect(`/admin/invoices?${new URLSearchParams(params)}`);

// General invoice (GN…) for anything without a category — owner, 2026-12-03. Typed lines; unit prices
// tax included or before tax as chosen; the bank account chosen is printed. Due date: the site's rule.
export async function issueGeneralInvoice(fd) {
  const { supabase } = await requireAdmin();
  const name = String(fd.get('name') || '').trim();
  if (!name) back({ err: 'name' });
  const lines = freeLines(fd);
  if (!lines.length) back({ err: 'noLines' });
  const bad = lines.some((l) => !l.description || !Number.isInteger(l.quantity) || l.quantity <= 0 || !Number.isInteger(l.unit_yen) || l.unit_yen < 0);
  if (bad) back({ err: 'badLine' });
  const taxMode = fd.get('tax') === 'inclusive' ? 'inclusive' : 'exclusive';
  const issued = jstToday();
  const { data: invId, error } = await supabase.rpc('issue_driver_invoice', {
    p_case: null,
    p_name: name,
    p_postal: normalizePostcode(fd.get('postal')) || '',
    p_address: String(fd.get('address') || ''),
    p_issued: issued,
    p_due: balanceDueDate(issued),
    p_tax_mode: taxMode,
    p_lines: lines,
    p_bank: bankLabel(String(fd.get('bank') || '')),
    p_code: 'GN',
    p_honorific: fd.get('honorific') === '御中' ? '御中' : '様',
  });
  if (error) back({ err: error.message.slice(0, 200) });
  const { data: inv } = await supabase.from('driver_invoices').select('invoice_no').eq('id', invId).maybeSingle();
  revalidatePath('/admin/invoices');
  back({ ok: 'issued', no: inv?.invoice_no || '' });
}

export async function cancelGeneralInvoice(fd) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc('cancel_driver_invoice', { p_id: String(fd.get('invoice') || '') });
  revalidatePath('/admin/invoices');
  back(error ? { err: error.message.slice(0, 200) } : { ok: 'cancelled' });
}

export async function markGeneralInvoicePaid(fd) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc('mark_driver_invoice_paid', { p_id: String(fd.get('invoice') || '') });
  revalidatePath('/admin/invoices');
  back(error ? { err: error.message.slice(0, 200) } : { ok: 'paid' });
}
