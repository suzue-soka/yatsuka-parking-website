'use server';

import { headers } from 'next/headers';
import { itemLabel } from '@/lib/value-items';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { sendMail, ownAddress } from '@/lib/mail';
import { requestApprovedMail, mfaResetMail, amanoOrderMail, applicationRejectedMail, applicationChangesMail, partnerInviteMail, machineLines } from '@/lib/content/mail';
import { SITE } from '@/lib/site';
import { uniqueAddresses } from '@/lib/addresses';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { discountText, priceLabel } from '@/lib/price-label';
import { discountType } from '@/lib/program-data';
import { parseCount } from '@/lib/occupancy';
import { occupancyText } from '@/lib/content/occupancy';
import { getAppLang } from '@/lib/app-lang';
import { revalidateHome, LOGO_BUCKET } from '@/lib/partner-logos';
import { machinesOf, amanoMachineLine } from '@/lib/button-ids';
import { parseRegNumber, checkApplicant, saveRegistryCheck } from '@/lib/nta';
import { parsePaperQty, paperText } from '@/lib/paper-order';
import { getContent } from '@/lib/content';
import { randomBytes } from 'node:crypto';
import { applicationSnapshot, EDIT_FIELDS, readService, tokenHash } from '@/lib/application-form';
import { normalizePostcode, postcodeDigits, postcodeText } from '@/lib/postcode';
import { programText } from '@/lib/content/program';
import { applyValuesText } from '@/lib/content/apply-values';
import { addWorkingDays } from '@/lib/holidays';
import { jstToday } from '@/lib/dates';
import { sendDisableMail, mailCopy } from '@/lib/termination';
import { untilText } from '@/lib/resubmit-dates';
import { linkable, linkAccount } from '@/lib/partner-account';
import { createInvite, inviteUntilText } from '@/lib/partner-invite';
import { normalizeAddressDash } from '@/lib/address-dash';

const back = (id, params) => redirect(`/admin/partners/${id}?${new URLSearchParams(params)}`);
const s = (fd, k, max = 300) => String(fd.get(k) ?? '').trim().slice(0, max);

async function origin() {
  const h = await headers();
  const host = h.get('x-forwarded-host') || h.get('host');
  const proto = h.get('x-forwarded-proto') || 'https';
  return `${proto}://${host}`;
}

// Invite the partner's contact email to the portal and link the account to the partner.
// The site sends its own invitation email (owner, 2026-12-06), so the shop reads the next steps in it.
// Its link is the site's own, valid for 7 days and used once (owner, 2026-12-23; lib/partner-invite.js):
// Supabase's links last only as long as the project's email OTP expiry. generateLink is still called here,
// only to create (or find) the account. If the link or the email cannot be made, Supabase's own invitation
// email goes out instead.
// Security audit findings 2, 7 and 8 (2026-12-16): an address that already belongs to an admin or to another
// partner's account is refused before any email goes out; linking a new account removes the partner's earlier
// accounts from it (public.link_partner_account).
async function invite(partner, actorId) {
  const admin = createAdminClient();
  const base = await origin();
  const redirectTo = `${base}/auth/callback?next=password`;
  const lang = partner.applied_lang || 'ja';
  let user = null;
  try {
    let { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email: partner.email, options: { redirectTo } });
    // An address that already has a confirmed account cannot be invited again: it gets a password link.
    if (error) ({ data, error } = await admin.auth.admin.generateLink({ type: 'recovery', email: partner.email, options: { redirectTo } }));
    if (error || !data?.user) throw new Error(error?.message || 'no account');
    user = data.user;
  } catch (e) {
    console.error('invitation account could not be made', e?.message);
  }
  // Checked before any email goes out (audit findings 2 and 8).
  if (user) await linkable(admin, user.id, partner.id);
  let sent = false;
  if (user) {
    try {
      const { token, expiresAt } = await createInvite(admin, { userId: user.id, partnerId: partner.id, lang });
      const url = `${base}/auth/invite?t=${encodeURIComponent(token)}`;
      await sendMail({ to: partner.email, ...partnerInviteMail(lang, { name: partner.name, url, until: inviteUntilText(lang, expiresAt) }) });
      sent = true;
    } catch (e) {
      console.error('own invitation email failed, using the Supabase invitation', e?.message);
    }
  }
  if (!sent) {
    const { data, error } = await admin.auth.admin.inviteUserByEmail(partner.email, { redirectTo });
    if (error) throw new Error(error.message);
    user = data.user;
  }
  await linkAccount(admin, user.id, partner, actorId);
}

// Owner's flow (2026-11-30): when 鈴江 approves a shop (or its extra machines), the shop's contact details
// and machine settings go to Amano by email, and Amano sends the order form to the shop. A copy goes to
// 鈴江's own mailbox. Returns 'sent', 'unset' (no Amano address yet) or the error text; never throws.
// Without a request id it sends the latest approved request (the application, or the last extra machines).
const addressList = (v) => String(v || '').split(',').map((a) => a.trim()).filter(Boolean);
// Each attempt is recorded with its result and time (owner, 2026-12-09): admin is warned until it is sent.
async function notifyAmano(supabase, partnerId, requestId = null) {
  const r = await amanoMail(supabase, partnerId, requestId);
  try {
    const { data: { user } } = await supabase.auth.getUser();
    const result = r.result === 'sent' || r.result === 'unset' ? r.result : 'failed';
    // A copy of the email itself (owner, 2026-12-11): recipients, subject and the full text, resends included
    await createAdminClient().from('amano_mails').insert({ partner_id: partnerId, request_id: r.reqId || requestId, result, error: result === 'failed' ? String(r.result).slice(0, 500) : null, sent_by: user?.id || null, ...mailCopy(r.copy) });
  } catch (e) {
    console.error('amano mail not recorded', e);
  }
  return r.result;
}
async function amanoMail(supabase, partnerId, requestId) {
  let reqId = null;
  let copy = null;
  const done = (result) => ({ result, reqId, copy });
  try {
    const to = addressList(SITE.amanoOrderEmail);
    if (!to.length) return done('unset');
    const cc = uniqueAddresses([...addressList(SITE.amanoOrderCc), ...addressList(SITE.amanoRequestCc), ownAddress()]);
    const { data: p } = await supabase
      .from('partners')
      .select('name, company_name, partner_code, representative, contact_name, address, phone, email, open_time, close_time, ticket_name')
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
    reqId = req?.id || null;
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
      company: p.company_name,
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
      ticketName: p.ticket_name || null,
      paper: req.kind === 'change' ? null : req.paper_roll || null,
      additional: req.kind === 'additional',
    });
    const envelope = { to: to.join(', '), cc: cc.length ? cc.join(', ') : undefined };
    copy = { ...envelope, subject: mail.subject, text: mail.text };
    await sendMail({ ...envelope, ...mail });
    return done('sent');
  } catch (e) {
    return done(e.message || 'error');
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
  const { supabase, claims } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('approve_application', { p_partner: id });
  if (error) back(id, { err: error.message });
  // A logo sent with the application is not approved with it: it stays waiting for Suzue's own check on the
  // partner page, like a logo sent later (owner, 2026-12-16; replaces the 2026-12-07 rule)
  const { data: partner } = await supabase.from('partners').select('id, name, email, applied_lang').eq('id', id).single();
  let inviteError = null;
  try {
    await invite(partner, claims.sub);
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
  const { supabase, claims } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { data: partner } = await supabase.from('partners').select('id, name, email, applied_lang').eq('id', id).single();
  try {
    await invite(partner, claims.sub);
  } catch (e) {
    back(id, { err: e.message });
  }
  back(id, { ok: 'invited' });
}

// Suzue's correction of an application and the request to re-submit it (owner, 2026-12-09; replaces the
// 2026-12-07 email that asked the shop to reply). The corrected application waits in `revision`; the shop
// gets the corrections and a personal link to its own application form, valid 15 working days. The
// application itself changes only when the shop re-submits (lib/actions/apply.js resubmitApplication).
export async function requestResubmission(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const RT = onbText(await getAppLang()).admin.resub;
  // Internal columns (notes, tokens, document path) are not granted to signed-in users, shops and admin alike
  // (Jose 2026-12-22): read the whole row with the service role, after requireAdmin.
  const { data: p } = await createAdminClient().from('partners').select('*').eq('id', id).single();
  if (!p || p.status !== 'applied') back(id, { err: 'application not found or already reviewed' });
  const { data: req } = await supabase.from('machine_requests').select('*').eq('partner_id', id).eq('kind', 'application').eq('status', 'pending').order('id', { ascending: false }).limit(1).maybeSingle();
  const base = applicationSnapshot(p, req);
  // The corrected entries, read and checked like the application form
  const fields = Object.fromEntries(EDIT_FIELDS.map((k) => [k, s(fd, k, k === 'address' || k === 'website' ? 300 : 200)]));
  fields.postal_code = normalizePostcode(fields.postal_code) || '';
  fields.address = normalizeAddressDash(fields.address);
  for (const k of ['store', 'category', 'representative', 'postal_code', 'address', 'public_phone', 'contact', 'email', 'paper_roll']) {
    if (!fields[k]) back(id, { err: `${k}: required` });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) back(id, { err: 'email' });
  if (!postcodeDigits(fields.postal_code)) back(id, { err: 'postal_code' });
  // Billing address (owner, 2026-12-25): Suzue types it for the shop to check; unticked = the store's 所在地 (empty)
  const billingOn = fd.get('billing_other') === 'on';
  fields.billing_postal_code = billingOn ? normalizePostcode(s(fd, 'billing_postal_code', 10)) || '' : '';
  fields.billing_address = billingOn ? normalizeAddressDash(s(fd, 'billing_address', 300)) : '';
  if (billingOn && !fields.billing_address) back(id, { err: 'billing_address: required' });
  if (billingOn && !postcodeDigits(fields.billing_postal_code)) back(id, { err: 'billing_postal_code' });
  // Suzue may set any amount (owner, 2026-12-24)
  const service = readService(fd, fields.category, { admin: true });
  if (service.error) back(id, { err: service.error });
  const sim = { ...service.simState, category: fields.category };
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const changed = [...EDIT_FIELDS, 'billing_postal_code', 'billing_address'].filter((k) => String(base.fields[k] ?? '') !== fields[k]);
  const baseItems = (req?.items || []).map((m) => m?.values || []);
  const serviceChanged =
    !same(baseItems, service.simState.machines) || base.sim.open !== service.simState.open || base.sim.close !== service.simState.close ||
    (base.sim.periods && !same(base.sim.periods, service.simState.periods)) || (base.sim.closedNote || '') !== service.simState.closedNote;
  if (serviceChanged) changed.push('service');
  const note = s(fd, 'note', 1000);
  const needDoc = fd.get('need_doc') === 'on';
  if (!changed.length && !note && !needDoc) back(id, { err: RT.nothing });

  // The changes as the shop reads them, in its language: label, before, after
  const lang = p.applied_lang || 'ja';
  const PT = programText(lang);
  const AV = applyValuesText(lang, 'apply');
  const shown = (k, v) => (k === 'category' ? PT.categories[v] || v : k === 'paper_roll' ? paperText(parsePaperQty(v), getContent(lang).validator.paper.items.map((x) => x.name), lang === 'en' ? ', ' : '、') : v);
  const label = { store: PT.f.store, company: PT.f.company, category: PT.f.category, representative: PT.f.representative, postal_code: postcodeText(lang).label, address: PT.f.address, public_phone: PT.f.publicPhone, website: PT.f.website, contact: PT.f.contact, phone: PT.f.phone, email: PT.f.email, paper_roll: AV.paperLabel, billing_postal_code: onbText(lang).company.fields.billing_postal_code, billing_address: PT.f.billingAddress };
  const changes = changed.filter((k) => k !== 'service').map((k) => [label[k], shown(k, base.fields[k]), shown(k, fields[k])]);
  if (serviceChanged) {
    const hours = (x) => (x.open && x.close ? `${x.open}〜${x.close}` : '');
    if (hours(base.sim) !== hours(service.simState)) changes.push([AV.hours, hours(base.sim), hours(service.simState)]);
    const before = machineLines(lang, (req?.items || []));
    const after = machineLines(lang, service.items);
    for (let i = 0; i < Math.max(before.length, after.length); i += 1) {
      if (before[i] !== after[i]) changes.push([AV.machine.replace('{n}', i + 1), before[i] || '', after[i] || '']);
    }
  }

  const token = randomBytes(24).toString('base64url');
  const until = addWorkingDays(jstToday(), 15);
  const revision = { fields, sim, changed, needDoc };
  const { error } = await supabase.rpc('request_application_resubmission', { p_partner: id, p_note: note || null, p_revision: revision, p_token_hash: tokenHash(token), p_until: until });
  revalidatePath('/admin');
  revalidatePath('/admin/partners');
  if (error) back(id, { err: error.message });
  let mailError = null;
  try {
    const path = lang === 'ja' ? '' : `/${lang}`;
    await sendMail({ to: p.email, ...applicationChangesMail(lang, { name: p.name, note, changes, needDoc, url: `${SITE.url}${path}/partners/resubmit/${token}`, until: untilText(lang, until) }) });
  } catch (e) {
    mailError = e.message || 'error';
  }
  if (mailError) back(id, { warn: mailError, wk: 'resubNoMail' });
  back(id, { ok: 'resubSent' });
}

// A phone call with the applicant during the review (owner, 2026-12-09)
export async function addApplicationCall(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('add_application_call', { p_partner: id, p_on: s(fd, 'called_on', 10), p_person: s(fd, 'person', 100) || null, p_note: s(fd, 'note', 1000) });
  back(id, error ? { err: error.message } : { ok: 'callSaved' });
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

// Approve or reject a partner's request for extra machines; on approval the partner is emailed.
export async function decideMachineRequest(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  // Only the two buttons decide; a form sent in any other way must not count as a rejection.
  const decision = s(fd, 'decision', 10);
  if (!['approve', 'reject'].includes(decision)) back(id, { err: 'decision' });
  const approve = decision === 'approve';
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

export async function closeInquiry(fd) {
  const { supabase } = await requireAdmin();
  const answer = s(fd, 'answer', 5000);
  if (!answer) redirect('/admin/requests?err=answer');
  const { error } = await supabase
    .from('inquiries')
    .update({ status: 'closed', admin_note: answer, closed_at: new Date().toISOString() })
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
  const decision = s(fd, 'decision', 10);
  if (!['approve', 'reject'].includes(decision)) redirect('/admin/requests?err=decision');
  const { error } = await supabase.rpc('review_change_request', {
    p_id: Number(s(fd, 'request', 20)),
    p_approve: decision === 'approve',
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
  const { data: p, error } = await admin.from('partners').select('name, company_name, address, doc_kind').eq('id', id).single();
  if (error) back(id, { err: error.message });
  const corporation = p.doc_kind === 'registry';
  const reg = parseRegNumber(s(fd, 'reg_number', 40), corporation);
  if (reg?.error) back(id, { warn: ' ', wk: 'regBad' });
  // 法人番号 check with the company name (owner, 2026-12-24 "+++")
  const check = await checkApplicant({ name: p.company_name || p.name, address: p.address, corporation, reg });
  const { error: upErr } = await admin.from('partners').update({ reg_number: reg?.number || null }).eq('id', id);
  if (upErr) back(id, { err: upErr.message });
  if (!(await saveRegistryCheck(admin, id, check))) back(id, { err: 'registry check not saved' });
  revalidatePath(`/admin/partners/${id}`);
  back(id, { ok: 'regChecked' });
}

// No usage for 3 months (owner, 2026-12-09): admin clears the flag by hand, which restarts the 3 months.
export async function resetUsageCheck(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('reset_usage_check', { p_partner: id });
  revalidatePath('/admin');
  back(id, error ? { err: error.message } : { ok: 'usageReset' });
}

// Termination (owner, 2026-12-09): notice date, end date and who asked. Amano is emailed on the end date by
// the daily job; after Amano has disabled the machine, admin sets 解約 (terminated).
const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v);
export async function scheduleTermination(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const notice = s(fd, 'notice', 10), end = s(fd, 'end', 10), by = s(fd, 'by', 10);
  if (!isDate(notice) || !isDate(end) || !['shop', 'suzue'].includes(by)) back(id, { err: 'date' });
  const { error } = await supabase.rpc('schedule_termination', { p_partner: id, p_notice: notice, p_end: end, p_by: by, p_note: s(fd, 'note', 1000) });
  back(id, error ? { err: error.message } : { ok: 'termSaved' });
}

export async function cancelTermination(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const { error } = await supabase.rpc('cancel_termination', { p_partner: id });
  back(id, error ? { err: error.message } : { ok: 'termCancelled' });
}

// Sends the disable request now, when the daily job could not (only from the end date on).
export async function sendAmanoDisable(fd) {
  const { claims } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const admin = createAdminClient();
  const { data: p } = await admin.from('partners').select('termination_on').eq('id', id).single();
  if (!p?.termination_on || p.termination_on > jstToday()) back(id, { err: 'before the end date' });
  const r = await sendDisableMail(admin, id, claims.sub);
  revalidatePath('/admin');
  back(id, amanoParams(r));
}

export async function terminatePartner(fd) {
  const { supabase } = await requireAdmin();
  const id = s(fd, 'id', 40);
  const day = s(fd, 'disabled_on', 10);
  if (!isDate(day)) back(id, { err: 'date' });
  const { error } = await supabase.rpc('terminate_partner', { p_partner: id, p_disabled_on: day });
  if (error) back(id, { err: error.message });
  revalidatePath('/admin');
  revalidatePath('/admin/partners');
  revalidateHome();
  back(id, { ok: 'terminated' });
}
