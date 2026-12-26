'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendMail, ownAddress } from '@/lib/mail';
import { amanoOrderMail } from '@/lib/content/mail';
import { SITE } from '@/lib/site';
import { addressList, uniqueAddresses } from '@/lib/addresses';
import { freePairs } from '@/lib/loaner-order';
import { jstToday } from '@/lib/dates';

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
  if (/not received yet/.test(error.message)) return 'notReceived';
  if (/no serial number/.test(error.message)) return 'noSerial';
  if (error.code === '23505' && /serial_no/.test(error.message)) return 'serialTaken';
  if (/no free loaner Btn/.test(error.message)) return 'noFreeIds';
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

// Lending screen (owner, 2026-12-26): every chosen loaner to one shop on one day, all or none (one loan row
// and one receipt number per machine). The screen only sends this when the machines hold all the shop's values.
export async function lendLoanerMachines(fd) {
  const { supabase } = await requireAdmin();
  const nos = [...new Set(fd.getAll('store_no').map(posInt))];
  const partner = text(fd, 'partner_id', 40);
  const lentOn = text(fd, 'lent_on', 10);
  if (!nos.length || nos.some((n) => !n || n > 99) || !partner || !DATE.test(lentOn)) to({ err: 'lendInput' });
  const { error } = await supabase.rpc('lend_loaner_machines', { p_store_nos: nos, p_partner: partner, p_lent_on: lentOn, p_note: text(fd, 'note', 500) });
  if (error) fail(error);
  done(nos.length > 1 ? 'lentMany' : 'loan');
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

// Suzue's own QR割引発券機 ordered from Amano (owner, 2026-12-22). The machines go into the register as ordered,
// with their Btn. IDs and values, and Amano gets the shops' order email. If the email cannot be sent, the
// machines are taken out again so the order can simply be made again; the attempt stays in loaner_orders.
// Owner, 2026-12-26: no paper rolls on this order; the email is shown before it is sent (previewLoanerOrder);
// Amano's Omiya office in cc (AMANO_REQUEST_CC).
const SUZUE = { name: '株式会社鈴江', address: '埼玉県草加市瀬崎1-7-20', phone: '048-924-2401' };
const two = (n) => String(n).padStart(2, '0');

// The order as typed: { count, machines: [{ b1, b2 }] } with 'full', a whole number or null, or { err }.
function readOrder(fd) {
  const count = Number(fd.get('count'));
  if (!Number.isInteger(count) || count < 1 || count > 4) return { err: 'input' };
  // One button: an amount, 'full' (全額無料) or '' (未使用)
  const button = (k) => {
    if (fd.get(`${k}_full`) === 'on') return 'full';
    const v = String(fd.get(k) || '').trim();
    return v === '' ? null : posInt(v) ?? false;
  };
  const machines = [];
  for (let i = 1; i <= count; i++) {
    const b1 = button(`m${i}_b1`);
    const b2 = button(`m${i}_b2`);
    if (b1 === false || b2 === false || (b1 === null && b2 === null)) return { err: 'orderInput' };
    machines.push({ b1, b2 });
  }
  if (!addressList(SITE.amanoOrderEmail).length) return { err: 'amanoUnset' };
  return { count, machines };
}

// The email for these machines and Btn. IDs (pairs: first Btn. ID of each machine, in order).
function orderMail(fd, machines, pairs) {
  const yen = (v) => (v === 'full' ? '全額無料' : v ? `${Number(v).toLocaleString('ja-JP')}円` : '未使用');
  const lines = machines.map((m, i) => [`QR割引発券機${i + 1}`, `店No.${two(pairs[i])}：${yen(m.b1)}、店No.${two(pairs[i] + 1)}：${yen(m.b2)}`]);
  const mail = amanoOrderMail({
    own: true,
    name: SUZUE.name,
    representative: text(fd, 'representative', 100),
    contact: text(fd, 'contact', 100),
    address: SUZUE.address,
    phone: SUZUE.phone,
    email: text(fd, 'email', 200),
    machines: lines,
    ticketName: text(fd, 'ticket_name', 10) || null,
  });
  const cc = uniqueAddresses([...addressList(SITE.amanoOrderCc), ...addressList(SITE.amanoRequestCc), ownAddress()]);
  return { mail, envelope: { to: addressList(SITE.amanoOrderEmail).join(', '), cc: cc.length ? cc.join(', ') : undefined } };
}

// Shows the email before it is sent: nothing is saved and nothing is sent. The Btn. IDs are the ones
// order_loaner_machines gives now.
export async function previewLoanerOrder(fd) {
  const { supabase } = await requireAdmin();
  const order = readOrder(fd);
  if (order.err) return { err: order.err };
  const [{ data: stores }, { data: loaners }] = await Promise.all([
    supabase.from('store_numbers').select('store_no, valid_to'),
    supabase.from('loaner_machines').select('store_no, store_no2'),
  ]);
  const pairs = freePairs(stores, loaners, jstToday());
  if (pairs.length < order.count) return { err: 'noFreeIds' };
  const { mail, envelope } = orderMail(fd, order.machines, pairs);
  return { to: envelope.to, cc: envelope.cc || '', subject: mail.subject, text: mail.text };
}

export async function orderLoanerMachines(fd) {
  const { supabase } = await requireAdmin();
  const order = readOrder(fd);
  if (order.err) to({ err: order.err, o: Number(fd.get('count')) || 1 });
  const { count, machines } = order;

  const { data: rows, error } = await supabase.rpc('order_loaner_machines', { p_machines: machines });
  if (error) fail(error);
  const orderId = rows?.[0]?.order_id;
  const pairs = [...rows].sort((a, b) => a.machine - b.machine).map((r) => r.store_no);
  const { mail, envelope } = orderMail(fd, machines, pairs);
  let result = 'sent';
  let errText = null;
  try {
    await sendMail({ ...envelope, ...mail });
  } catch (e) {
    result = 'failed';
    errText = String(e?.message || e).slice(0, 500);
  }
  const admin = createAdminClient();
  await admin.from('loaner_orders').update({ result, error: errText, to_addr: envelope.to, cc_addr: envelope.cc || null, subject: mail.subject, body: mail.text }).eq('id', orderId);
  if (result !== 'sent') {
    await admin.from('loaner_machines').delete().eq('order_id', orderId);
    revalidatePath(BASE);
    to({ err: 'orderFailed', m: errText || '', o: count });
  }
  done('ordered');
}

// A machine ordered from Amano has arrived: its serial number and the day it came.
export async function receiveLoanerMachine(fd) {
  const { supabase } = await requireAdmin();
  const storeNo = posInt(fd.get('store_no'));
  const serial = text(fd, 'serial_no', 100);
  const day = text(fd, 'received_on', 10);
  if (!storeNo || !serial || !DATE.test(day)) to({ err: 'receiveInput' });
  const { error } = await supabase.rpc('receive_loaner_machine', { p_store_no: storeNo, p_serial_no: serial, p_received_on: day });
  if (error) fail(error);
  done('received');
}
