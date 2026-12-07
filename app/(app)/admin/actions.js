'use server';

import { headers } from 'next/headers';
import { itemLabel } from '@/lib/value-items';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendMail, ownAddress } from '@/lib/mail';
import { shippedMail, requestApprovedMail, mfaResetMail, amanoOrderMail, applicationRejectedMail, applicationChangesMail, partnerInviteMail } from '@/lib/content/mail';
import { SITE } from '@/lib/site';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { discountText, priceLabel } from '@/lib/price-label';
import { discountType } from '@/lib/program-data';
import { carrierFor } from '@/lib/carriers';
import { parseCount } from '@/lib/occupancy';
import { occupancyText } from '@/lib/content/occupancy';
import { getAppLang } from '@/lib/app-lang';
import { revalidateHome, promotePendingLogo, LOGO_BUCKET } from '@/lib/partner-logos';
import { machinesOf, amanoMachineLine } from '@/lib/button-ids';
import { parseRegNumber, checkApplicant } from '@/lib/nta';

const back = (id, params) => redirect(`/admin/partners/${id}?${new URLSearchParams(params)}`);
const s = (fd, k, max = 300) => String(fd.get(k) ?? '').trim().slice(0, max);

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || 'https';
  return `${proto}://${host}`;
}

// Invite the partner's contact email to the portal and link the account to the partner.
// The site sends its own invitation email with a one-time link (owner, 2026-12-06), so the shop reads the
// next steps in it. If the link or the email cannot be made, Supabase's own invitation email goes out instead.
async function invite(partner) {
  const admin = createAdminClient();
  const base = await origin();
  const redirectTo = `${base}/auth/callback?next=password`;
  let user = null;
  try {
    let { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email: partner.email, options: { redirectTo } });
    // An address that already has a confirmed account cannot be invited again: send a password link.
    if (error) ({ data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: partner.email, options: { redirectTo } }));
    const token = data?.properties?.hashed_token;
    if (error || !token || !data.user) throw new Error(error?.message || 'no link');
    const type = data.properties.verification_type === 'recovery' ? 'recovery' : 'invite';
    const url = `${base}/auth/confirm?token_hash=${encodeURIComponent(token)}&type=${type}`;
    await sendMail({ to: partner.email, ...partnerInviteMail(partner.applied_lang || 'ja', { name: partner.name, url }) });
    user = data.user;
  } catch (e) {
    console.error('own invitation email failed, using the Supabase invitation', e?.message);
    const { data, error } = await admin.auth.admin.inviteUserByEmail(partner.email, { redirectTo });
    if (error) throw new Error(error.message);
    user = data.user;
  }
  const { error: pErr } = await admin
    .from('profiles')
    .upsert({ id: user.id, role: 'partner', partner_id: partner.id, preferred_lang: partner.applied_lang || null }, { onConflict: 'id' });
  if (pErr) throw new Error(pErr.message);
}

// Owner's flow (2026-11-30): when 鈴江 approves a shop (or its extra machines), the shop's contact details
// and machine settings go to Amano by email, and Amano sends the order form to the shop. A copy goes to
// 鈴江's own mailbox. Returns 'sent', 'unset' (no Amano address yet) or the error text; never throws.
// Without a request id it sends the latest approved request (the application, or the last extra machines).
const addressList = (v) => String(v || '').split(',').map((a) => a.trim()).filter(Boolean);
async function notifyAmano(supabase, partnerId, requestId = null) {
  try {
    const to = addressList(SITE.amanoOrderEmail);
    if (!to.length) return 'unset';
    const cc = [...new Set([...addressList(SITE.amanoOrderCc), ownAddress()].filter(Boolean))];
    const { data: p } = await supabase
      .from('partners')
      .select('name, partner_code, representative, contact_name, address, phone, email, open_time, close_time')
      .eq('id', partnerId)
      .single();
    // paper_roll (owner, 2026-12-07) is read when its column exists; otherwise the request is read without it
    const reqQuery = (cols) => {
      let q = supabase.from('machine_requests').select(cols).eq('partner_id', partnerId).eq('status', 'approved').order('id', { ascending: false }).limit(1);
      if (requestId) q = q.eq('id', requestId);
      return q;
    };
    let { data: reqs, error: reqErr } = await reqQuery('id, kind, items, open_time, close_time, start_on, target, paper_roll');
    if (reqErr) ({ data: reqs } = await reqQuery('id, kind, items, open_time, close_time, start_on, target'));
    const req = (reqs || [])[0];
    const items = req?.items || [];
    if (!p || !items.length) throw new Error('no approved machine request');
    const T = appText('ja');
    const yenText = (v) => (v === 'full' ? '全額無料' : T.yen(Number(v).toLocaleString('ja-JP')));
    // Each button with its 店No. (the Btn. ID given at approval; owner, 2026-12-06). An order lists the
    // machines of that request; a settings change lists the shop's machines with the values after the change.
    const { data: btnRows } = await supabase.from('store_numbers').select('store_no, machine_no, button, value, valid_to, request_id').eq('partner_id', partnerId).not('machine_no', 'is', null);
    const numbered = machinesOf((btnRows || []).filter((r) => req.kind === 'change' || r.request_id === req.id));
    // A shop from before the Btn. IDs has no such rows: the values are listed per button as before.
    const machines = numbered.length
      ? numbered.map((m) => [`QR割引発券機${m.no}`, amanoMachineLine(m)])
      : items.map((m) =>
          Array.isArray(m?.values)
            ? m.values.map((v, i) => `ボタン${i + 1} ${yenText(v)}`).join('、')
            : (m?.discounts || []).map((c, i) => `ボタン${i + 1} ${codeText(T, c)}`).join('、'),
        );
    const mail = amanoOrderMail({
      name: p.name,
      representative: p.representative,
      contact: p.contact_name,
      address: p.address,
      phone: p.phone,
      email: p.email,
      // A settings change carries its own opening hours and wished start date (owner, 2026-12-06)
      hours: req.kind === 'change' && req.open_time && req.close_time ? `${req.open_time}〜${req.close_time}` : p.open_time && p.close_time ? `${p.open_time}〜${p.close_time}` : null,
      change: req.kind === 'change',
      start: req.kind === 'change' ? req.start_on : null,
      target: req.kind === 'change' ? req.target || 'すべてのQR割引発券機' : null,
      machines,
      paper: req.kind === 'change' ? null : req.paper_roll || null,
      additional: req.kind === 'additional',
    });
    await sendMail({ to: to.join(', '), cc: cc.length ? cc.join(', ') : undefined, ...mail });
    return 'sent';
  } catch (e) {
    return e.message || 'error';
  }
}
// Old-style discount code as price first, discount in brackets: 300円（1時間無料）.
function codeText(T, c) {
  const d = discountType(c);
  if (!d) return c;
  return priceLabel(T.yen(d.yen.toLocaleString('ja-JP')), d.hours ? T.discount(d.hours) : null);
}
// Query parameters that tell the next page what happened to the Amano email.
const amanoParams = (r) => (r === 'sent' ? { amano: 'sent' } : r === 'unset' ? { amano: 'unset' } : { amano: 'failed', amanoErr: String(r).slice(0, 200) });

// Send (again) the email for Amano from the partner's page.
export async function sendAmanoOrder(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  back(id, amanoParams(await notifyAmano(supabase, id)));
}

export async function approveApplication(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('approve_application', { p_partner: id });
  if (error) back(id, { err: error.message });
  // A logo sent with the application is approved with it (owner, 2026-12-07)
  const { data: lp } = await supabase.from('partners').select('id, logo_path, logo_pending_path').eq('id', id).single();
  const logoError = lp?.logo_pending_path ? await promotePendingLogo(createAdminClient(), lp) : null;
  if (logoError) console.error('approve: logo not approved', logoError);
  const { data: partner } = await supabase.from('partners').select('id, name, email, applied_lang').eq('id', id).single();
  let inviteError = null;
  try {
    await invite(partner);
  } catch (e) {
    inviteError = e.message;
  }
  // Two Btn. IDs per machine, given by the system at approval (owner, 2026-12-06), before Amano is told.
  const { data: appReq } = await supabase.from('machine_requests').select('id').eq('partner_id', id).eq('kind', 'application').eq('status', 'approved').order('id', { ascending: false }).limit(1).maybeSingle();
  const { error: btnError } = appReq ? await supabase.rpc('assign_button_ids', { p_request: appReq.id }) : { error: null };
  const amano = btnError ? { amano: 'failed', amanoErr: btnError.message.slice(0, 200) } : amanoParams(await notifyAmano(supabase, id));
  revalidatePath('/admin');
  revalidatePath('/admin/partners');
  // Back to the list, where the row now shows 承認済み.
  if (inviteError) back(id, { warn: inviteError, ...amano });
  redirect(`/admin/partners?${new URLSearchParams({ ok: 'invited', name: partner?.name || '', ...amano })}`);
}

export async function resendInvite(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { data: partner } = await supabase.from('partners').select('id, name, email, applied_lang').eq('id', id).single();
  try {
    await invite(partner);
  } catch (e) {
    back(id, { err: e.message });
  }
  back(id, { ok: 'invited' });
}

// Ask the applicant to check or correct something (owner, 2026-12-07): the application stays 'applied',
// the text is kept on the record and emailed to the shop, which answers by replying to that email.
export async function requestApplicationChanges(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const note = s(fd, 'fix_note', 1000);
  const { error } = await supabase.rpc('request_application_changes', { p_partner: id, p_note: note });
  revalidatePath('/admin');
  revalidatePath('/admin/partners');
  if (error) back(id, { err: error.message });
  let mailError = null;
  try {
    const { data: p } = await supabase.from('partners').select('name, email, applied_lang').eq('id', id).single();
    await sendMail({ to: p.email, ...applicationChangesMail(p.applied_lang || 'ja', { name: p.name, note }) });
  } catch (e) {
    mailError = e.message || 'error';
  }
  if (mailError) back(id, { warn: mailError, wk: 'fixNoMail' });
  back(id, { ok: 'fixSent' });
}

export async function rejectApplication(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('reject_application', { p_partner: id, p_note: s(fd, 'note', 1000) || null });
  revalidatePath('/admin');
  revalidatePath('/admin/partners');
  if (error) back(id, { err: error.message });
  // A logo sent with the application is deleted when the application is rejected (owner, 2026-12-07)
  const { data: lp } = await supabase.from('partners').select('logo_pending_path').eq('id', id).single();
  if (lp?.logo_pending_path) {
    const admin = createAdminClient();
    await admin.storage.from(LOGO_BUCKET).remove([lp.logo_pending_path]);
    await admin.from('partners').update({ logo_pending_path: null }).eq('id', id);
  }
  // The shop is told by email (owner, 2026-12-06); the reason stays in the record.
  let mailError = null;
  try {
    const { data: p } = await supabase.from('partners').select('name, email, applied_lang').eq('id', id).single();
    await sendMail({ to: p.email, ...applicationRejectedMail(p.applied_lang || 'ja', { name: p.name }) });
  } catch (e) {
    mailError = e.message || 'error';
  }
  if (mailError) back(id, { warn: mailError, wk: 'rejectNoMail' });
  redirect(`/admin/partners?${new URLSearchParams({ ok: 'rejected' })}`);
}

export async function confirmPayment(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('confirm_bank_payment', {
    p_invoice: s(fd, 'invoice', 40),
    p_paid_on: s(fd, 'paid_on', 10),
    p_amount: Number(s(fd, 'amount', 12)),
    p_note: s(fd, 'note', 500) || null,
  });
  revalidatePath('/admin');
  back(id, error ? { err: error.message } : { ok: 'saved' });
}

// Dashboard: the combined setup request (all partners) was sent to Amano.
export async function markAllAmanoOrdered(fd) {
  const { supabase } = await requireAdmin();
  const ids = fd.getAll('ids').map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  const { error } = await supabase.rpc('mark_machines_amano_ordered', { p_machine_ids: ids, p_date: s(fd, 'date', 10) || null });
  revalidatePath('/admin');
  redirect(`/admin/partners?${new URLSearchParams(error ? { err: error.message } : { ok: 'amanoOrdered' })}`);
}

export async function markAmanoOrdered(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('mark_amano_ordered', { p_partner: id, p_date: s(fd, 'date', 10) || null });
  revalidatePath('/admin');
  back(id, error ? { err: error.message } : { ok: 'amanoOrdered' });
}

// Cancel an unpaid machine order (e.g. long overdue). Paid orders are final.
export async function cancelMachineOrder(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('cancel_unpaid_machine_order', { p_invoice: s(fd, 'invoice', 40) });
  revalidatePath('/admin');
  back(id, error ? { err: error.message } : { ok: 'orderCancelled' });
}

// Approve or reject a partner's request for extra machines; on approval the partner is emailed.
export async function decideMachineRequest(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const approve = s(fd, 'decision', 10) === 'approve';
  const reqId = Number(fd.get('request')) || 0;
  // A settings change for one machine: which machine it is must be known before approving (the Btn. IDs
  // stay, only the values change; owner, 2026-12-06). A shop with one machine needs no choice.
  let machineNo = Number(fd.get('machine_no')) || null;
  const { data: before } = await supabase.from('machine_requests').select('kind, target').eq('id', reqId).eq('partner_id', id).maybeSingle();
  if (approve && before?.kind === 'change' && before.target) {
    const { data: rows } = await supabase.from('store_numbers').select('machine_no, valid_to').eq('partner_id', id).not('machine_no', 'is', null);
    const nos = [...new Set((rows || []).filter((r) => !r.valid_to).map((r) => r.machine_no))];
    if (nos.length === 1) machineNo = nos[0];
    if (nos.length > 1 && !nos.includes(machineNo)) back(id, { err: onbText(await getAppLang()).admin.reqNeedMachine });
  }
  const { error } = await supabase.rpc('decide_machine_request', { p_id: reqId, p_approve: approve, p_note: s(fd, 'note', 500) || null });
  revalidatePath('/admin');
  if (error) back(id, { err: error.message });
  if (!approve) back(id, { ok: 'reqDecided' });
  const { error: btnError } =
    before?.kind === 'change'
      ? await supabase.rpc('apply_button_values', { p_request: reqId, p_machine_no: machineNo })
      : await supabase.rpc('assign_button_ids', { p_request: reqId });
  if (btnError) back(id, { err: btnError.message });

  let mailError = null;
  try {
    const [{ data: p }, { data: r }, { data: prof }] = await Promise.all([
      supabase.from('partners').select('name, partner_code, email, applied_lang').eq('id', id).single(),
      supabase.from('machine_requests').select('items, kind').eq('id', reqId).single(),
      supabase.from('profiles').select('preferred_lang').eq('partner_id', id).limit(1).maybeSingle(),
    ]);
    if (!p?.email) throw new Error('no email address');
    const lang = prof?.preferred_lang || p.applied_lang || 'ja';
    const T = appText(lang);
    const mail = requestApprovedMail(lang, {
      name: p.name,
      code: p.partner_code,
      lines: r.items.map((m) => itemLabel(m, (v) => T.yen(v.toLocaleString('ja-JP')), (c) => discountText(T, c))),
      portalUrl: `${await origin()}/portal/billing`,
      change: r.kind === 'change',
    });
    await sendMail({ to: p.email, ...mail });
  } catch (e) {
    mailError = e.message;
  }
  const amano = amanoParams(await notifyAmano(supabase, id, reqId));
  if (mailError) back(id, { warn: mailError, wk: 'reqNoMail', ...amano });
  back(id, { ok: 'reqDecided', ...amano });
}

// Reset a partner's two-step verification (after confirming their identity) and tell them by email.
export async function resetPartnerMfa(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('reset_partner_mfa', { p_partner: id });
  if (error) back(id, { err: error.message });
  let mailError = null;
  try {
    const [{ data: p }, { data: prof }] = await Promise.all([
      supabase.from('partners').select('name, email, applied_lang').eq('id', id).single(),
      supabase.from('profiles').select('preferred_lang').eq('partner_id', id).limit(1).maybeSingle(),
    ]);
    if (!p?.email) throw new Error('no email address');
    const lang = prof?.preferred_lang || p.applied_lang || 'ja';
    await sendMail({ to: p.email, ...mfaResetMail(lang, { name: p.name, loginUrl: `${await origin()}/login` }) });
  } catch (e) {
    mailError = e.message;
  }
  if (mailError) back(id, { warn: mailError, wk: 'mfaResetNoMail' });
  back(id, { ok: 'mfaReset' });
}

export async function recordShipment(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const serials = {};
  for (const [k, v] of fd.entries()) {
    const m = /^serial_(\d+)$/.exec(k);
    if (m) serials[m[1]] = String(v).trim().slice(0, 100);
  }
  const { error } = await supabase.rpc('record_shipment', {
    p_partner: id,
    p_serials: serials,
    p_carrier: s(fd, 'carrier', 100),
    p_tracking: s(fd, 'tracking', 100),
    p_shipped_on: s(fd, 'shipped_on', 10),
    p_received_on: s(fd, 'received_on', 10) || null,
  });
  revalidatePath('/admin');
  if (error) back(id, { err: error.message });

  // Tell the partner by email, in their language. The shipment stays recorded even if the email fails.
  let mailError = null;
  try {
    const [{ data: p }, { data: last }, { data: prof }] = await Promise.all([
      supabase.from('partners').select('name, partner_code, email, applied_lang').eq('id', id).single(),
      supabase.from('machines').select('id, delivery_note_no').eq('partner_id', id).not('shipped_on', 'is', null).order('id', { ascending: false }).limit(1).single(),
      supabase.from('profiles').select('preferred_lang').eq('partner_id', id).limit(1).maybeSingle(),
    ]);
    const { data: shipped } = await supabase.from('machines').select('*').eq('delivery_note_no', last.delivery_note_no).order('machine_no');
    if (!p?.email) throw new Error('no email address');
    const lang = prof?.preferred_lang || p.applied_lang || 'ja';
    const m = shipped[0];
    const carrier = carrierFor(m?.carrier);
    const mail = shippedMail(lang, {
      name: p.name,
      code: p.partner_code,
      machines: shipped.map((x) => ({ code: x.machine_code, model: x.model, serial: x.serial_no })),
      shippedOn: m?.shipped_on,
      carrierName: carrier ? carrier[lang] || carrier.ja : m?.carrier,
      carrierUrl: carrier?.url || null,
      tracking: m?.tracking_no,
      portalUrl: `${await origin()}/portal/billing`,
      deliveryNoteUrl: `${await origin()}/portal/machines/${m.id}/delivery-note?download=1`,
    });
    await sendMail({ to: p.email, ...mail });
  } catch (e) {
    mailError = e.message;
  }
  if (mailError) back(id, { warn: mailError, wk: 'shippedNoMail' });
  back(id, { ok: 'shippedMailed' });
}

export async function startService(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const stores = [0, 1]
    .map((i) => ({ store_no: Number(s(fd, `store_no_${i}`, 6)), discount_code: s(fd, `discount_${i}`, 10) }))
    .filter((x) => x.store_no > 0 && x.discount_code);
  const { error } = await supabase.rpc('start_service', { p_partner: id, p_from: s(fd, 'from', 10), p_stores: stores });
  revalidatePath('/admin');
  back(id, error ? { err: error.message } : { ok: 'saved' });
}

// The shop's machine has arrived from Amano and is in use (owner, 2026-12-06): approved → 利用中.
// In the flow where the shop orders from Amano there is no shipment to record here, so nothing else set
// this status; the home page logo box and "partner stores in service" count only shops in service.
export async function putInService(fd) {
  const { claims } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const from = s(fd, 'from', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) back(id, { err: 'date' });
  const admin = createAdminClient();
  const { data, error } = await admin.from('partners').update({ status: 'active', active_from: from }).eq('id', id).eq('status', 'approved').select('id');
  if (error || !data?.length) back(id, { err: error?.message || 'not approved' });
  await admin.from('audit_log').insert({ actor: claims.sub, action: 'put_in_service', entity: 'partner', entity_id: id, detail: { from } });
  revalidatePath('/admin');
  revalidatePath('/admin/partners');
  revalidateHome();
  back(id, { ok: 'serviceStarted' });
}

export async function closeInquiry(fd) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase
    .from('inquiries')
    .update({ status: 'closed', admin_note: s(fd, 'answer', 5000) || null, closed_at: new Date().toISOString() })
    .eq('id', Number(s(fd, 'inquiry', 20)));
  revalidatePath('/admin/requests');
  redirect(`/admin/requests?${new URLSearchParams(error ? { err: error.message } : { ok: 'saved' })}`);
}

export async function confirmMachineReport(fd) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc('confirm_machine_report', { p_id: Number(s(fd, 'report', 20)), p_note: s(fd, 'note', 2000) });
  revalidatePath('/admin/requests');
  redirect(`/admin/requests?${new URLSearchParams(error ? { err: error.message } : { ok: 'saved' })}`);
}

export async function reviewChange(fd) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc('review_change_request', {
    p_id: Number(s(fd, 'request', 20)),
    p_approve: s(fd, 'decision', 10) === 'approve',
    p_note: s(fd, 'note', 1000) || null,
  });
  revalidatePath('/admin/requests');
  redirect(`/admin/requests?${new URLSearchParams(error ? { err: error.message } : { ok: 'saved' })}`);
}

// Full-sign (満車) count management (owner, 2026-12-01): active monthly contracts (Park Direct), Times Car
// Share cars, 鈴江's own cars, and the cars inside.
// The form has all cars inside and the monthly, Times and 鈴江 cars inside; the table keeps the hourly
// cars (the difference) and those other cars. An empty box is saved as "not entered"; the hourly count
// needs both boxes. More than 128 contracts is saved too; the panel warns.
export async function saveOccupancy(fd) {
  const { supabase } = await requireAdmin();
  const total = parseCount(fd.get('total'));
  const reserved = parseCount(fd.get('reserved'));
  const fail = (err) => redirect(`/admin/hourly?${new URLSearchParams({ err })}`);
  const ot = occupancyText(await getAppLang());
  const times = parseCount(fd.get('times'));
  const own = parseCount(fd.get('own'));
  if (times == null || own == null) fail(ot.enterCars);
  if (total != null && reserved == null) fail(ot.needReserved);
  if (total != null && reserved > total) fail(ot.inconsistent);
  const { error } = await supabase.rpc('set_parking_occupancy', {
    p_contracts: parseCount(fd.get('contracts')),
    p_times: times,
    p_own: own,
    p_hourly: total == null ? null : total - reserved,
    p_monthly: reserved,
  });
  revalidatePath('/admin');
  revalidatePath('/admin/hourly');
  if (error) fail(error.message);
  redirect('/admin/hourly?ok=occupancySaved');
}

// Check the applicant again on the National Tax Agency's public data (owner, 2026-12-07): after the
// application ID is set, or with a number the admin reads off the document (blank = name search).
export async function recheckRegistry(fd) {
  await requireAdmin();
  const id = s(fd, 'id', 40);
  const admin = createAdminClient();
  const { data: p, error } = await admin.from('partners').select('name, address, doc_kind').eq('id', id).single();
  if (error) back(id, { err: error.message });
  const corporation = p.doc_kind === 'registry';
  const reg = parseRegNumber(s(fd, 'reg_number', 40), corporation);
  if (reg?.error) back(id, { warn: ' ', wk: 'regBad' });
  const check = await checkApplicant({ name: p.name, address: p.address, corporation, reg });
  const { error: upErr } = await admin.from('partners').update({ reg_number: reg?.number || null, registry_check: check }).eq('id', id);
  if (upErr) back(id, { err: upErr.message });
  revalidatePath(`/admin/partners/${id}`);
  back(id, { ok: 'regChecked' });
}
