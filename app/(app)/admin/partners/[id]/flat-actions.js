'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { linkAccount } from '@/lib/partner-account';

// Flat-fee contracts of a partner (owner, 2026-12-02).
const back = (id, params) => redirect(`/admin/partners/${id}?${new URLSearchParams(params)}#flat`);
const text = (fd, k, max) => String(fd.get(k) || '').trim().slice(0, max);
const posInt = (v) => {
  const n = Number(String(v || '').replace(/[,，円\s]/g, ''));
  return Number.isInteger(n) && n > 0 ? n : null;
};
const MONTH = /^\d{4}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/;

function fail(id, error) {
  if (error.code === '23P01') back(id, { flatErr: 'overlap' });
  if (error.code === '23514') back(id, { flatErr: 'order' });
  back(id, { err: error.message.slice(0, 200) });
}
function done(id, ok) {
  revalidatePath(`/admin/partners/${id}`);
  revalidatePath('/admin/partners/usage');
  revalidatePath('/portal');
  back(id, { ok });
}

export async function saveFlatContract(fd) {
  const { supabase } = await requireAdmin();
  const id = text(fd, 'id', 40);
  if (!UUID.test(id)) redirect('/admin/partners');
  const contractId = posInt(fd.get('contract'));
  const from = text(fd, 'from', 7);
  const to = text(fd, 'to', 7);
  const bySpaces = fd.get('kind') === 'spaces';
  const monthly = bySpaces ? null : posInt(fd.get('monthly_yen'));
  const spaces = bySpaces ? posInt(fd.get('spaces')) : null;
  const unit = bySpaces ? posInt(fd.get('unit_yen')) : null;
  if (!MONTH.test(from) || (to && !MONTH.test(to)) || (bySpaces ? !spaces || !unit : !monthly)) back(id, { flatErr: 'input' });
  // Automatic renewal (owner, 2026-12-16): needs the last month of the first term; an end notice needs day and side.
  const autoRenew = fd.get('auto_renew') === 'on';
  const notice = posInt(fd.get('notice_months'));
  const noticeOn = text(fd, 'end_notice_on', 10);
  const noticeBy = text(fd, 'end_notice_by', 10);
  if (autoRenew && !to) back(id, { flatErr: 'renewEnd' });
  if (!notice || notice > 12 || (noticeOn && !/^\d{4}-\d{2}-\d{2}$/.test(noticeOn))) back(id, { flatErr: 'input' });
  if (Boolean(noticeOn) !== ['suzue', 'partner'].includes(noticeBy)) back(id, { flatErr: 'noticeBy' });
  const { error } = await supabase.rpc('save_flat_fee_contract', {
    p_id: contractId,
    p_partner: id,
    p_from: `${from}-01`,
    p_to: to ? `${to}-01` : null,
    p_monthly_yen: monthly,
    p_spaces: spaces,
    p_unit_yen: unit,
    p_show_usage: fd.get('show_usage') === 'on',
    p_note: text(fd, 'note', 500),
    p_auto_renew: autoRenew,
    p_notice_months: notice,
    p_end_notice_on: noticeOn || null,
    p_end_notice_by: noticeOn ? noticeBy : null,
  });
  if (error) fail(id, error);
  done(id, 'flatSaved');
}

export async function deleteFlatContract(fd) {
  const { supabase } = await requireAdmin();
  const id = text(fd, 'id', 40);
  if (!UUID.test(id)) redirect('/admin/partners');
  const { error } = await supabase.rpc('delete_flat_fee_contract', { p_id: posInt(fd.get('contract')) });
  if (error) fail(id, error);
  done(id, 'flatRemoved');
}

// Stores with a flat fee that came in without an application (マツモトキヨシ, ダイソー) have no email or
// account yet: save the address on the partner and send the portal invitation.
export async function inviteFlatPartner(fd) {
  const { claims } = await requireAdmin();
  const id = text(fd, 'id', 40);
  const email = text(fd, 'email', 200).toLowerCase();
  if (!UUID.test(id)) redirect('/admin/partners');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) back(id, { flatErr: 'email' });
  const admin = createAdminClient();
  const { data: partner, error: pErr } = await admin.from('partners').update({ email }).eq('id', id).select('id, applied_lang').single();
  if (pErr) back(id, { err: pErr.message.slice(0, 200) });
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') || 'https'}://${h.get('x-forwarded-host') || h.get('host')}`;
  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${origin}/auth/callback?next=password` });
  if (error) back(id, { err: error.message.slice(0, 200) });
  // Refused for an admin or another partner's account; earlier accounts of this partner are removed (audit 2, 7).
  try {
    await linkAccount(admin, data.user.id, partner, claims.sub);
  } catch (e) {
    back(id, { err: e.message.slice(0, 200) });
  }
  revalidatePath(`/admin/partners/${id}`);
  back(id, { ok: 'flatInvited' });
}

// The month's transfer from the partner was received (owner, 2026-12-02: the flat fee is paid by transfer,
// without an invoice). Confirming again corrects the day or amount.
export async function confirmFlatReceipt(fd) {
  const { supabase } = await requireAdmin();
  const id = text(fd, 'id', 40);
  if (!UUID.test(id)) redirect('/admin/partners');
  const month = text(fd, 'month', 10);
  const day = text(fd, 'received_on', 10);
  const amount = posInt(fd.get('amount'));
  if (!/^\d{4}-\d{2}-01$/.test(month) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !amount) back(id, { flatErr: 'input' });
  const { error } = await supabase.rpc('confirm_flat_fee_receipt', {
    p_partner: id,
    p_month: month,
    p_received_on: day,
    p_amount_yen: amount,
    p_note: text(fd, 'note', 500),
  });
  if (error) fail(id, error);
  done(id, 'flatReceived');
}

export async function deleteFlatReceipt(fd) {
  const { supabase } = await requireAdmin();
  const id = text(fd, 'id', 40);
  if (!UUID.test(id)) redirect('/admin/partners');
  const { error } = await supabase.rpc('delete_flat_fee_receipt', { p_id: posInt(fd.get('receipt')) });
  if (error) fail(id, error);
  done(id, 'flatReceiptRemoved');
}
