'use server';

import { randomUUID } from 'node:crypto';
import { createAdminClient, secretKeyShape } from '@/lib/supabase/admin';
import { CATEGORIES, DOC_KINDS, MAX_DOC_BYTES } from '@/lib/program-data';
import { valueItems, simTypes } from '@/lib/value-items';
import { sendMail, ownAddress, mailConfigured } from '@/lib/mail';
import { applicationReceivedMail, newApplicationNotice } from '@/lib/content/mail';
import { SITE } from '@/lib/site';
import { getContent } from '@/lib/content';
import { LOGO_BUCKET, LOGO_MAX_BYTES, sniffLogo } from '@/lib/partner-logos';
import { cleanSchedule, longestPeriod, scheduleText, closedDaysText } from '@/lib/schedule';
import { parseRegNumber, checkApplicant } from '@/lib/nta';

const LANGS = ['ja', 'en', 'zh'];

// File type from its first bytes, not from the name or the browser's claim.
function sniff(bytes) {
  if (bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return { ext: 'pdf', type: 'application/pdf' };
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', type: 'image/png' };
  return null;
}

const text = (fd, k, max = 200) => String(fd.get(k) ?? '').trim().slice(0, max);
const customers = (fd) => {
  const n = Number(fd.get('monthly_customers'));
  return Number.isInteger(n) && n >= 1 && n <= 99999 ? String(n) : null;
};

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

  const v = {
    name: text(fd, 'company'),
    category: text(fd, 'category', 20),
    representative: text(fd, 'representative'),
    contact_name: text(fd, 'contact'),
    address: text(fd, 'address', 300),
    // The number for the public (information sheet) and the business number if different (owner, 2026-12-07)
    public_phone: text(fd, 'public_phone', 30),
    phone: text(fd, 'phone', 30) || text(fd, 'public_phone', 30),
    email: text(fd, 'email', 200).toLowerCase(),
    website: text(fd, 'website', 300) || null,
    doc_kind: text(fd, 'doc_kind', 20),
  };
  if (!v.name || !v.representative || !v.contact_name || !v.address || !v.public_phone || !v.email) return { error: 'required' };
  if (!CATEGORIES.includes(v.category) || !DOC_KINDS.includes(v.doc_kind)) return { error: 'required' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return { error: 'email' };
  if (v.website && !/^https?:\/\//i.test(v.website)) v.website = `https://${v.website}`;
  // Optional 法人番号 (corporations) or invoice registration number (sole proprietors), owner 2026-12-07
  const reg = parseRegNumber(text(fd, 'reg_number', 40), v.doc_kind === 'registry');
  if (reg?.error) return { error: 'regNumber' };

  // Rule B (owner, 2026-11-29): opening hours, and 1–5 machines each with 1–2 validation values in yen
  // (one of valueSteps: the parking fee hour by hour from opening, lib/value-items.js).
  const picked = valueItems(fd);
  if (!picked) return { error: 'discounts' };
  const { items } = picked;
  // Opening hours by period (owner, 2026-12-06). They are kept only when their longest period is the one
  // the values were calculated with; otherwise the record shows the single opening and closing time.
  const pad = (v) => String(v).padStart(5, '0');
  const sched = cleanSchedule(String(fd.get('schedule') || ''));
  const long = sched && longestPeriod(sched);
  const schedOk = Boolean(long) && pad(long.open) === pad(picked.open) && pad(long.close) === pad(picked.close);
  const hoursText = (schedOk && scheduleText('ja', sched).slice(0, 300)) || `${picked.open}〜${picked.close}`;
  // Closed days the day rows cannot say (元日, 毎月第3水曜日) are added as the shop typed them (owner, 2026-12-07)
  const closedText = [schedOk ? closedDaysText('ja', sched) : '', text(fd, 'closed_note', 100)].filter(Boolean).join('、');

  // Paper roll set chosen as the last step (owner, 2026-12-07), required; kept by its Japanese name for Amano
  const paperItem = getContent('ja').validator.paper.items[Number(text(fd, 'paper_roll', 2))];
  if (!/^\d$/.test(text(fd, 'paper_roll', 2)) || !paperItem) return { error: 'required' };
  const paperRoll = `SP-7 ${paperItem.name}`;

  if (fd.get('terms') !== 'on' || fd.get('privacy') !== 'on' || fd.get('antisocial') !== 'on') return { error: 'consent' };

  const file = fd.get('document');
  if (!file || typeof file === 'string' || file.size === 0 || file.size > MAX_DOC_BYTES) return { error: 'file' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniff(bytes);
  if (!kind) return { error: 'file' };

  // Optional logo in step 6 (owner, 2026-12-07): PNG, JPEG or WebP up to 2 MB, checked by its first bytes
  const logoFile = fd.get('logo');
  let logo = null;
  if (logoFile && typeof logoFile !== 'string' && logoFile.size > 0) {
    if (logoFile.size > LOGO_MAX_BYTES) return { error: 'logo' };
    const logoBytes = new Uint8Array(await logoFile.arrayBuffer());
    const logoKind = sniffLogo(logoBytes);
    if (!logoKind) return { error: 'logo' };
    logo = { bytes: logoBytes, kind: logoKind };
  }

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

  const now = new Date();
  const path = `${now.toISOString().slice(0, 7)}/${randomUUID()}.${kind.ext}`;
  const { error: upErr } = await admin.storage.from('applications').upload(path, bytes, { contentType: kind.type, upsert: false });
  if (upErr) {
    console.error('apply: upload failed', upErr.message);
    return { error: 'server', code: 'E3' };
  }

  const at = now.toISOString();
  // Text of the information sheet as the shop left it under its consent (owner, 2026-12-07)
  const sign = fd.get('permission_b') === 'on'
    ? { name: text(fd, 'sign_name', 100), line: text(fd, 'sign_line', 100), phone: text(fd, 'sign_phone', 30), hours: text(fd, 'sign_hours', 300), closed: text(fd, 'sign_closed', 100), benefit: text(fd, 'sign_benefit', 200) }
    : null;
  const { public_phone: publicPhone, ...base } = v;
  const row = {
    ...base,
    status: 'applied',
    open_time: picked.open,
    // Customers per month from the cost estimate (owner, 2026-11-30); shown in admin as 利用予定（月）.
    expected_usage: customers(fd),
    close_time: picked.close,
    // Shown in the portal's store information, where the shop can change it (owner, 2026-12-06)
    // The opening hours as the shop entered them (lunch break, weekdays, holidays); the days without
    // hours go to 定休日. open_time / close_time above are the longest period (owner, 2026-12-06).
    hours: hoursText,
    ...(closedText ? { holidays: closedText } : {}),
    doc_path: path,
    terms_agreed_at: at,
    privacy_agreed_at: at,
    antisocial_declared_at: at,
    permission_a: fd.get('permission_a') === 'on',
    permission_b: fd.get('permission_b') === 'on',
    applied_lang: appLang,
  };
  // While the SQL for the two new columns has not been run, the application is saved without them
  // (the public number and the sheet text are then not kept)
  let { data: created, error: insErr } = await admin.from('partners').insert({ ...row, public_phone: publicPhone, sign_sheet: sign }).select('id').single();
  if (insErr && /public_phone|sign_sheet/.test(insErr.message || '')) {
    console.error('apply: public_phone / sign_sheet columns missing', insErr.message);
    ({ data: created, error: insErr } = await admin.from('partners').insert(row).select('id').single());
  }
  if (insErr) {
    await admin.storage.from('applications').remove([path]);
    console.error('apply: insert failed', insErr.message);
    return { error: 'server', code: 'E4' };
  }
  // Check on the National Tax Agency's public data, shown to the admin beside 承認 (owner, 2026-12-07).
  // Saved apart from the application, so that a missing column or a slow answer never fails it.
  const check = await checkApplicant({ name: v.name, address: v.address, corporation: v.doc_kind === 'registry', reg });
  const { error: chkErr } = await admin.from('partners').update({ reg_number: reg?.number || null, registry_check: check }).eq('id', created.id);
  if (chkErr) console.error('apply: registry check not recorded', chkErr.message);
  // The logo waits with the application and is approved with it (admin approveApplication); a logo that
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
  // The paper roll too (column paper_roll); while its SQL has not been run, the request is saved without it
  let { error: reqErr } = await admin.from('machine_requests').insert({ ...request, sim_types: simTypes(fd), paper_roll: paperRoll });
  if (reqErr) ({ error: reqErr } = await admin.from('machine_requests').insert({ ...request, sim_types: simTypes(fd) }));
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
