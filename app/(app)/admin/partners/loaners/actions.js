'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';

const BASE = '/admin/partners/loaners';
const to = (params) => redirect(`${BASE}?${new URLSearchParams(params)}`);
const text = (fd, k, max) => String(fd.get(k) || '').trim().slice(0, max);
const posInt = (v) => {
  const n = Number(String(v || '').replace(/[,，円\s]/g, ''));
  return Number.isInteger(n) && n > 0 ? n : null;
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Database errors shown as plain messages (codes are read by the page from lib/content/loaners.js).
function errCode(error) {
  if (error.code === '23P01') return 'overlap'; // machine_loans_one_store_at_a_time
  if (error.code === '23514') return 'order'; // returned_on >= lent_on
  if (/loans on record/.test(error.message)) return 'hasLoans';
  if (/own store ID/.test(error.message)) return 'storeNoTaken';
  return null;
}
function fail(error) {
  const code = errCode(error);
  to(code ? { err: code } : { err: 'other', m: error.message.slice(0, 200) });
}
function done(ok) {
  revalidatePath(BASE);
  revalidatePath('/admin/partners/usage');
  to({ ok });
}

// Add a loaner to the register, or update it when its first Btn. ID is already there.
export async function saveLoanerMachine(fd) {
  const { supabase } = await requireAdmin();
  const storeNo = posInt(fd.get('store_no'));
  // One Btn. ID per button (owner, 2026-12-06); a button can be 全額無料 instead of an amount.
  const storeNo2 = fd.get('store_no2') ? posInt(fd.get('store_no2')) : null;
  const b1 = fd.get('button1_yen') ? posInt(fd.get('button1_yen')) : null;
  const b2 = fd.get('button2_yen') ? posInt(fd.get('button2_yen')) : null;
  const full1 = fd.get('button1_full') === 'on';
  const full2 = fd.get('button2_full') === 'on';
  if (!storeNo || storeNo > 99 || (fd.get('store_no2') && (!storeNo2 || storeNo2 > 99 || storeNo2 === storeNo)) || (fd.get('button1_yen') && !b1) || (fd.get('button2_yen') && !b2)) to({ err: 'input' });
  const { error } = await supabase.rpc('save_loaner_machine', {
    p_store_no: storeNo,
    p_model: text(fd, 'model', 100),
    p_serial_no: text(fd, 'serial_no', 100),
    p_button1_yen: b1,
    p_button2_yen: b2,
    p_note: text(fd, 'note', 500),
    p_store_no2: storeNo2,
    p_button1_full: full1,
    p_button2_full: full2,
  });
  if (error) fail(error);
  done('machine');
}

export async function removeLoanerMachine(fd) {
  const { supabase } = await requireAdmin();
  const storeNo = posInt(fd.get('store_no'));
  if (!storeNo) to({ err: 'input' });
  const { error } = await supabase.rpc('remove_loaner_machine', { p_store_no: storeNo });
  if (error) fail(error);
  done('machineRemoved');
}

// Record a loan (no id) or change one. An empty collection day = still at the store.
export async function saveMachineLoan(fd) {
  const { supabase } = await requireAdmin();
  const id = fd.get('id') ? posInt(fd.get('id')) : null;
  const storeNo = posInt(fd.get('store_no'));
  const partner = text(fd, 'partner_id', 40);
  const lentOn = text(fd, 'lent_on', 10);
  const returnedOn = text(fd, 'returned_on', 10);
  if ((fd.get('id') && !id) || !storeNo || !partner || !DATE.test(lentOn) || (returnedOn && !DATE.test(returnedOn))) to({ err: 'input' });
  const { error } = await supabase.rpc('save_machine_loan', {
    p_id: id,
    p_store_no: storeNo,
    p_partner: partner,
    p_lent_on: lentOn,
    p_returned_on: returnedOn || null,
    p_note: text(fd, 'note', 500),
  });
  if (error) fail(error);
  done('loan');
}

// Set the collection day of a loan that is still open.
export async function returnMachineLoan(fd) {
  const { supabase } = await requireAdmin();
  const id = posInt(fd.get('id'));
  const returnedOn = text(fd, 'returned_on', 10);
  if (!id || !DATE.test(returnedOn)) to({ err: 'input' });
  const { data: loan, error: readErr } = await supabase.from('machine_loans').select('store_no, partner_id, lent_on, note').eq('id', id).single();
  if (readErr) fail(readErr);
  const { error } = await supabase.rpc('save_machine_loan', {
    p_id: id,
    p_store_no: loan.store_no,
    p_partner: loan.partner_id,
    p_lent_on: loan.lent_on,
    p_returned_on: returnedOn,
    p_note: loan.note || '',
  });
  if (error) fail(error);
  done('loan');
}

export async function deleteMachineLoan(fd) {
  const { supabase } = await requireAdmin();
  const id = posInt(fd.get('id'));
  if (!id) to({ err: 'input' });
  const { error } = await supabase.rpc('delete_machine_loan', { p_id: id });
  if (error) fail(error);
  done('loanRemoved');
}
