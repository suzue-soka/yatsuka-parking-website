'use server';

import { randomUUID } from 'node:crypto';
import { createAdminClient, secretKeyShape } from '@/lib/supabase/admin';
import { sendMail, ownAddress, mailConfigured } from '@/lib/mail';
import { applicationReceivedMail, newApplicationNotice } from '@/lib/content/mail';
import { SITE } from '@/lib/site';
import { LOGO_BUCKET } from '@/lib/partner-logos';
import { checkApplicant, saveRegistryCheck } from '@/lib/nta';
import { readShop, readService, consented, readDoc, readLogo, readSign, signProblem, text, partnerForToken, correctionAmounts } from '@/lib/application-form';
import { jstToday } from '@/lib/dates';
import { PARTNER_TERMS } from '@/lib/content/partner-terms';

const LANGS = ['ja', 'en', 'zh'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Statuses in which a shop's application or partnership is still open (rejected and terminated are not)
const OPEN = ['applied', 'approved', 'active', 'suspended'];
async function openWithEmail(admin, email, exceptId = null) {
  let q = admin.from('partners').select('id').in('status', OPEN).ilike('email', email.replace(/[\\%_]/g, '\\$&'));
  if (exceptId) q = q.neq('id', exceptId);
  const { data } = await q.limit(1);
  return Boolean(data?.length);
}
// Public partner application (no login). Returns { ok } or { error: key }.
export async function submitApplication(lang, prevState, fd) {
  const appLang = LANGS.includes(lang) ? lang : 'ja';

  // Bots: hidden field must stay empty and the form must have been open a few seconds.
  // Named so that browsers do not fill it in (a field named company_url could be autofilled with the shop's
  // website, and the application was then silently dropped; owner's test 2026-12-08). Logged when it fires.
  if (text(fd, 'hp_x7')) {
    console.error('apply: hidden bot field was filled, application not saved');
    return { ok: true };
  }
  const started = Number(fd.get('started') || 0);
  if (!started || Date.now() - started < 3000) return { error: 'tooMany' };

  const shop = readShop(fd);
  if (shop.error) return shop;
  const { v, reg } = shop;
  const service = readService(fd, v.category);
  if (service.error) return service;
  const { items, hoursText, closedText, paperRoll, types, simState, expectedUsage, picked } = service;
  if (!consented(fd)) return { error: 'consent' };
  const signErr = signProblem(readSign(fd), v.category);
  if (signErr) return signErr;
  const doc = await readDoc(fd);
  if (!doc) return { error: 'file' };
  if (doc.error) return doc;
  const logo = await readLogo(fd);
  if (logo?.error) return logo;

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    console.error('apply: SUPABASE_SECRET_KEY is not set');
    return { error: 'server', code: 'E1' };
  }

  // Simple limits: 3 applications per email per day, 30 per hour in total.
  const dayAgo = new Date(Date.now() - 86400000).toISOString();
  const hourAgo = new Date(Date.now() - 3600000).toISOString();
  const [{ count: byEmail, error: e1, status: s1 }, { count: total, error: e2 }] = await Promise.all([
    admin.from('partners').select('id', { count: 'exact', head: true }).eq('email', v.email).gte('created_at', dayAgo),
    admin.from('partners').select('id', { count: 'exact', head: true }).eq('status', 'applied').gte('created_at', hourAgo),
  ]);
  if (e1 || e2) {
    const err = e1 || e2;
    console.error('apply: database rejected the request', err.message);
    // Code shows only the kind of key and the HTTP status, never the key itself.
    return { error: 'server', code: `E2-${secretKeyShape()}-${s1}` };
  }
  if ((byEmail ?? 0) >= 3 || (total ?? 0) >= 30) return { error: 'tooMany' };

  // One token per opened form (owner, 2026-12-09): the same form sent twice is saved once.
  const formToken = UUID.test(String(fd.get('form_token') || '')) ? String(fd.get('form_token')) : null;
  if (formToken) {
    const { data: sameForm } = await admin.from('partners').select('id').eq('form_token', formToken).maybeSingle();
    if (sameForm) return { ok: true };
  }
  // One open application or partnership per email address (owner, 2026-12-09); a rejected shop may apply again.
  if (await openWithEmail(admin, v.email)) return { error: 'duplicate' };

  const now = new Date();
  const path = `${now.toISOString().slice(0, 7)}/${randomUUID()}.${doc.kind.ext}`;
  const { error: upErr } = await admin.storage.from('applications').upload(path, doc.bytes, { contentType: doc.kind.type, upsert: false });
  if (upErr) {
    console.error('apply: upload failed', upErr.message);
    return { error: 'server', code: 'E3' };
  }

  const at = now.toISOString();
  const sign = readSign(fd);
  // Store name printed on the QR discount ticket, Amano's ②店舗名 (owner, 2026-12-11)
  const ticketName = [...text(fd, 'ticket_name', 40)].slice(0, 10).join('') || null;
  const { public_phone: publicPhone, ...base } = v;
  const row = {
    ...base,
    status: 'applied',
    form_token: formToken,
    open_time: picked.open,
    // Customers per month from the cost estimate (owner, 2026-11-30); shown in admin as 利用予定（月）.
    expected_usage: expectedUsage,
    close_time: picked.close,
    // Shown in the portal's store information, where the shop can change it (owner, 2026-12-06)
    // The opening hours as the shop entered them (lunch break, weekdays, holidays); the days without
    // hours go to 定休日. open_time / close_time above are the longest period (owner, 2026-12-06).
    hours: hoursText,
    ...(closedText ? { holidays: closedText } : {}),
    doc_path: path,
    terms_agreed_at: at,
    terms_version: PARTNER_TERMS.version,
    privacy_agreed_at: at,
    antisocial_declared_at: at,
    permission_a: fd.get('permission_a') === 'on',
    permission_b: fd.get('permission_b') === 'on',
    applied_lang: appLang,
  };
  // While the SQL for the new columns has not been run, the application is saved without them
  // (the public number, the sheet text and the ticket name are then not kept)
  let { data: created, error: insErr } = await admin.from('partners').insert({ ...row, public_phone: publicPhone, sign_sheet: sign, ticket_name: ticketName }).select('id').single();
  if (insErr && /public_phone|sign_sheet|ticket_name/.test(insErr.message || '')) {
    console.error('apply: public_phone / sign_sheet / ticket_name columns missing', insErr.message);
    ({ data: created, error: insErr } = await admin.from('partners').insert(row).select('id').single());
  }
  if (insErr) {
    await admin.storage.from('applications').remove([path]);
    // The database rules caught a second send of the same form, or a second open application (index names
    // in 20261209000600_one_application_per_email.sql)
    if (/partners_form_token_key/.test(insErr.message || '')) return { ok: true };
    if (/partners_one_open_email/.test(insErr.message || '')) return { error: 'duplicate' };
    console.error('apply: insert failed', insErr.message);
    return { error: 'server', code: 'E4' };
  }
  // Check on the National Tax Agency's public data, shown to the admin beside 承認 (owner, 2026-12-07).
  // Saved apart from the application, so that a missing column or a slow answer never fails it.
  // 法人番号 check with the company name (owner, 2026-12-24 "+++")
  const check = await checkApplicant({ name: v.company_name || v.name, address: v.address, corporation: v.doc_kind === 'registry', reg });
  const { error: chkErr } = await admin.from('partners').update({ reg_number: reg?.number || null }).eq('id', created.id);
  if (chkErr) console.error('apply: registration number not recorded', chkErr.message);
  await saveRegistryCheck(admin, created.id, check);
  // The logo waits for Suzue's own check on the partner page, apart from the application (owner, 2026-12-16); a logo that
  // cannot be stored never fails the application
  if (logo) {
    const logoPath = `pending/${created.id}/${randomUUID()}.${logo.kind.ext}`;
    const { error: lErr } = await admin.storage.from(LOGO_BUCKET).upload(logoPath, logo.bytes, { contentType: logo.kind.type, upsert: false });
    if (lErr) console.error('apply: logo upload failed', lErr.message);
    else {
      const { error: luErr } = await admin.from('partners').update({ logo_pending_path: logoPath, logo_uploaded_at: at }).eq('id', created.id);
      if (luErr) {
        console.error('apply: logo not recorded', luErr.message);
        await admin.storage.from(LOGO_BUCKET).remove([logoPath]);
      }
    }
  }
  // The customer types ride along for a later settings change (column sim_types; saved without it if missing)
  const request = { partner_id: created.id, kind: 'application', items };
  // The paper roll too (column paper_roll) and the simulator entries (column sim_state, owner 2026-12-09);
  // while their SQL has not been run, the request is saved without them
  let { error: reqErr } = await admin.from('machine_requests').insert({ ...request, sim_types: types, paper_roll: paperRoll, sim_state: simState });
  if (reqErr) ({ error: reqErr } = await admin.from('machine_requests').insert({ ...request, sim_types: types, paper_roll: paperRoll }));
  if (reqErr) ({ error: reqErr } = await admin.from('machine_requests').insert({ ...request, sim_types: types }));
  if (reqErr) ({ error: reqErr } = await admin.from('machine_requests').insert(request));
  if (reqErr) {
    // Keep the application; the admin sees the requested discounts and can follow up.
    console.error('apply: machine request insert failed', reqErr.message);
  }
  // Emails (owner, 2026-12-06): what was applied for goes to the shop, a notice to 鈴江's own mailbox.
  // A mail that cannot be sent never fails the application.
  if (mailConfigured()) {
    const hours = hoursText;
    const mails = [
      { to: v.email, ...applicationReceivedMail(appLang, { name: v.name, hours, items }) },
      { to: ownAddress(), ...newApplicationNotice({ name: v.name, contact: v.contact_name, phone: v.phone, email: v.email, hours, items, url: `${SITE.url}/admin/partners/${created.id}` }) },
    ];
    for (const m of mails) {
      try {
        await sendMail(m);
      } catch (e) {
        console.error('apply: mail failed', e.message);
      }
    }
  }
  return { ok: true };
}

// Re-submission from the link Suzue emailed (owner, 2026-12-09): the shop's own application form, filled in
// with Suzue's corrections. The same checks as a first application; the proof document already sent is kept
// unless Suzue asked for a new one or the shop sends another. Returns { ok } or { error: key }.
export async function resubmitApplication(lang, token, prevState, fd) {
  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return { error: 'server', code: 'E1' };
  }
  const p = await partnerForToken(admin, token, jstToday());
  if (!p) return { error: 'expired' };
  const appLang = LANGS.includes(lang) ? lang : p.applied_lang || 'ja';

  const shop = readShop(fd);
  if (shop.error) return shop;
  const { v, reg } = shop;
  // Amounts above the shop limit that Suzue set in its correction stay allowed (owner, 2026-12-24)
  const service = readService(fd, v.category, { extra: correctionAmounts(p.revision) });
  if (service.error) return service;
  const { items, hoursText, closedText, paperRoll, types, simState, expectedUsage, picked } = service;
  if (!consented(fd)) return { error: 'consent' };
  const signErr = signProblem(readSign(fd), v.category);
  if (signErr) return signErr;
  const doc = await readDoc(fd);
  if (doc?.error) return doc;
  if (!doc && (p.revision?.needDoc || !p.doc_path)) return { error: 'file' };
  const logo = await readLogo(fd);
  if (logo?.error) return logo;

  // A new document replaces the one sent before
  let docPath = p.doc_path;
  if (doc) {
    docPath = `${new Date().toISOString().slice(0, 7)}/${randomUUID()}.${doc.kind.ext}`;
    const { error: upErr } = await admin.storage.from('applications').upload(docPath, doc.bytes, { contentType: doc.kind.type, upsert: false });
    if (upErr) {
      console.error('resubmit: upload failed', upErr.message);
      return { error: 'server', code: 'E3' };
    }
  }
  const at = new Date().toISOString();
  const { public_phone: publicPhone, ...base } = v;
  const row = {
    ...base,
    public_phone: publicPhone,
    sign_sheet: readSign(fd),
    ticket_name: [...text(fd, 'ticket_name', 40)].slice(0, 10).join('') || null,
    open_time: picked.open,
    close_time: picked.close,
    expected_usage: expectedUsage,
    hours: hoursText,
    holidays: closedText || null,
    doc_path: docPath,
    terms_agreed_at: at,
    terms_version: PARTNER_TERMS.version,
    privacy_agreed_at: at,
    antisocial_declared_at: at,
    permission_a: fd.get('permission_a') === 'on',
    permission_b: fd.get('permission_b') === 'on',
    // The link is used once; Suzue's correction is now the application itself
    resubmitted_at: at,
    resubmit_token_hash: null,
    revision: null,
  };
  if (await openWithEmail(admin, v.email, p.id)) {
    if (doc) await admin.storage.from('applications').remove([docPath]);
    return { error: 'duplicate' };
  }
  let { error: upPartner } = await admin.from('partners').update(row).eq('id', p.id).eq('status', 'applied');
  if (upPartner && /ticket_name/.test(upPartner.message || '')) {
    // The SQL for the ticket name has not been run: saved without it
    const { ticket_name: _skip, ...rest } = row;
    ({ error: upPartner } = await admin.from('partners').update(rest).eq('id', p.id).eq('status', 'applied'));
  }
  if (upPartner) {
    if (doc) await admin.storage.from('applications').remove([docPath]);
    console.error('resubmit: update failed', upPartner.message);
    return { error: 'server', code: 'E4' };
  }
  if (doc && p.doc_path) await admin.storage.from('applications').remove([p.doc_path]);
  const { error: reqErr } = await admin
    .from('machine_requests')
    .update({ items, sim_types: types, paper_roll: paperRoll, sim_state: simState })
    .eq('partner_id', p.id)
    .eq('kind', 'application')
    .eq('status', 'pending');
  if (reqErr) console.error('resubmit: machine request not updated', reqErr.message);
  const check = await checkApplicant({ name: v.company_name || v.name, address: v.address, corporation: v.doc_kind === 'registry', reg });
  await admin.from('partners').update({ reg_number: reg?.number || null }).eq('id', p.id);
  await saveRegistryCheck(admin, p.id, check);
  if (logo) {
    const logoPath = `pending/${p.id}/${randomUUID()}.${logo.kind.ext}`;
    const { error: lErr } = await admin.storage.from(LOGO_BUCKET).upload(logoPath, logo.bytes, { contentType: logo.kind.type, upsert: false });
    if (!lErr) {
      if (p.logo_pending_path) await admin.storage.from(LOGO_BUCKET).remove([p.logo_pending_path]);
      await admin.from('partners').update({ logo_pending_path: logoPath, logo_uploaded_at: at }).eq('id', p.id);
    }
  }
  await admin.from('audit_log').insert({ actor: null, action: 'resubmit_application', entity: 'partner', entity_id: p.id, detail: { items, new_document: Boolean(doc) } });
  if (mailConfigured()) {
    const mails = [
      { to: v.email, ...applicationReceivedMail(appLang, { name: v.name, hours: hoursText, items, resubmit: true }) },
      { to: ownAddress(), ...newApplicationNotice({ name: v.name, contact: v.contact_name, phone: v.phone, email: v.email, hours: hoursText, items, url: `${SITE.url}/admin/partners/${p.id}`, resubmit: true }) },
    ];
    for (const m of mails) {
      try {
        await sendMail(m);
      } catch (e) {
        console.error('resubmit: mail failed', e.message);
      }
    }
  }
  return { ok: true };
}
