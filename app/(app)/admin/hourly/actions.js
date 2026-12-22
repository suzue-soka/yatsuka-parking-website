'use server';

import { redirect } from 'next/navigation';
import { normalizePostcode } from '@/lib/postcode';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { jstToday } from '@/lib/dates';
import { balanceDueDate } from '@/lib/holidays';
import { partLines, parkingLine } from '@/lib/driver-invoice';
import { bankLabel } from '@/lib/bank-accounts';

const back = (id, params) => redirect(`/admin/hourly/cases/${id}?${new URLSearchParams(params)}`);
const STATUSES = ['new', 'contacted', 'invoiced', 'paid', 'closed'];

export async function setCaseStatus(fd) {
  const { supabase } = await requireAdmin();
  const id = Number(fd.get('id'));
  const status = String(fd.get('status') || '');
  if (!Number.isInteger(id) || !STATUSES.includes(status)) back(id, { err: 'status' });
  const { error } = await supabase.rpc('set_ams_case_status', { p_id: id, p_status: status });
  revalidatePath('/admin');
  revalidatePath('/admin/hourly');
  back(id, error ? { err: error.message.slice(0, 200) } : { ok: 'status' });
}

// Driver invoice (DR…). Unpaid exit: one 駐車料金 line, tax included. Accident: ticked parts, +10%.
// Due date: the site's rule for invoices issued mid-month (owner, 2026-12-02).
export async function issueDriverInvoice(fd) {
  const { supabase } = await requireAdmin();
  const id = Number(fd.get('id'));
  if (!Number.isInteger(id)) redirect('/admin/hourly');
  const { data: c } = await supabase.from('ams_cases').select('kind, entered_at, exited_at').eq('id', id).maybeSingle();
  if (!c) redirect('/admin/hourly');
  const name = String(fd.get('name') || '').trim();
  if (!name) back(id, { err: 'name' });
  let lines;
  let taxMode;
  if (c.kind === 'unpaid') {
    const amount = Number(String(fd.get('amount') || '').replace(/[,円\s]/g, ''));
    lines = Number.isInteger(amount) && amount > 0 ? [parkingLine(amount, c.entered_at, c.exited_at)] : [];
    taxMode = 'inclusive';
  } else {
    lines = partLines((k) => fd.get(k));
    taxMode = 'exclusive';
  }
  if (!lines.length) back(id, { err: 'noLines' });
  const issued = jstToday();
  const { data: invId, error } = await supabase.rpc('issue_driver_invoice', {
    p_case: id,
    p_name: name,
    p_postal: normalizePostcode(fd.get('postal')) || '',
    p_address: String(fd.get('address') || ''),
    p_issued: issued,
    p_due: balanceDueDate(issued),
    p_tax_mode: taxMode,
    p_lines: lines,
    p_bank: bankLabel(String(fd.get('bank') || '')),
    p_code: 'DR',
    p_honorific: fd.get('honorific') === '御中' ? '御中' : '様',
  });
  if (error) back(id, { err: error.message.slice(0, 200) });
  const { data: inv } = await supabase.from('driver_invoices').select('invoice_no').eq('id', invId).maybeSingle();
  revalidatePath('/admin');
  revalidatePath('/admin/hourly');
  back(id, { ok: 'issued', no: inv?.invoice_no || '' });
}

export async function cancelDriverInvoice(fd) {
  const { supabase } = await requireAdmin();
  const id = Number(fd.get('case'));
  const { error } = await supabase.rpc('cancel_driver_invoice', { p_id: String(fd.get('invoice') || '') });
  revalidatePath('/admin/hourly');
  back(id, error ? { err: error.message.slice(0, 200) } : { ok: 'cancelled' });
}
