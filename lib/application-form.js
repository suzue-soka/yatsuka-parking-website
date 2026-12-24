// Reading the partner application form (/partners), shared by the first application and the re-submission
// (owner, 2026-12-09). Returns { error } with the key of programText().errors, or the checked entries.
import { createHash } from 'node:crypto';
import { CATEGORIES, DOC_KINDS, MAX_DOC_BYTES } from './program-data.js';
import { valueItems, simTypes, longCovers } from './value-items.js';
import { sniffLogo, LOGO_MAX_BYTES } from './partner-logos.js';
import { cleanSchedule, longestPeriod, scheduleText, closedDaysText } from './schedule.js';
import { parseRegNumber } from './nta.js';
import { getContent } from './content/index.js';
import { parsePaperQty, paperText, paperQtyOf } from './paper-order.js';
import { normalizePostcode, postcodeDigits } from './postcode.js';
import { normalizePhone } from './phone.js';
import { FULL } from './value-items.js';

const PAPER_NAMES = () => getContent('ja').validator.paper.items.map((x) => x.name);

// File type from its first bytes, not from the name or the browser's claim.
export function sniffDoc(bytes) {
  if (bytes.length > 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return { ext: 'pdf', type: 'application/pdf' };
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', type: 'image/png' };
  return null;
}

export const text = (fd, k, max = 200) => String(fd.get(k) ?? '').trim().slice(0, max);
const customers = (fd) => {
  const n = Number(fd.get('monthly_customers'));
  return Number.isInteger(n) && n >= 1 && n <= 99999 ? String(n) : null;
};

/** The shop's details (steps 1, 3 and 4), checked. Returns { error } or { v, reg }. */
export function readShop(fd) {
  const v = {
    // Store name and company name in two boxes (owner, 2026-12-24 "+++"); the company name is optional and goes
    // on invoices (approve_application copies it into billing_name) and into the 法人番号 check
    name: text(fd, 'store'),
    company_name: text(fd, 'company') || null,
    category: text(fd, 'category', 20),
    representative: text(fd, 'representative'),
    contact_name: text(fd, 'contact'),
    // Postcode on its own field, saved as 340-0022 (owner, 2026-12-22)
    postal_code: normalizePostcode(text(fd, 'postal_code', 10)),
    address: text(fd, 'address', 300),
    // The number for the public (information sheet) and the business number if different (owner, 2026-12-07)
    // Written in half width with hyphens, whatever the keyboard typed (test 2026-12-23)
    public_phone: normalizePhone(text(fd, 'public_phone', 30)),
    phone: normalizePhone(text(fd, 'phone', 30) || text(fd, 'public_phone', 30)),
    email: text(fd, 'email', 200).toLowerCase(),
    website: text(fd, 'website', 300) || null,
    doc_kind: text(fd, 'doc_kind', 20),
  };
  if (!v.name || !v.representative || !v.contact_name || !v.address || !v.public_phone || !v.email) return { error: 'required' };
  if (!postcodeDigits(v.postal_code)) return { error: 'postal' };
  if (!CATEGORIES.includes(v.category) || !DOC_KINDS.includes(v.doc_kind)) return { error: 'required' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) return { error: 'email' };
  // Invoices to another address (Jose 2026-12-22): only when its box is ticked; null = the contact email
  v.invoice_email = fd.get('invoice_other') === 'on' ? text(fd, 'invoice_email', 200).toLowerCase() || null : null;
  if (fd.get('invoice_other') === 'on' && !v.invoice_email) return { error: 'required' };
  if (v.invoice_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.invoice_email)) return { error: 'email' };
  // Billing address printed on invoices (owner, 2026-12-24 JST): only when its box is ticked; null = 所在地,
  // which approve_application copies into billing_address
  // with its own postcode and address autofill (owner, 2026-12-24 JST)
  const billingOn = fd.get('billing_other') === 'on';
  v.billing_postal_code = billingOn ? normalizePostcode(text(fd, 'billing_postal_code', 10)) : null;
  v.billing_address = billingOn ? text(fd, 'billing_address', 300) || null : null;
  if (billingOn && (!v.billing_address || !v.billing_postal_code)) return { error: 'required' };
  if (billingOn && !postcodeDigits(v.billing_postal_code)) return { error: 'postal' };
  if (v.website && !/^https?:\/\//i.test(v.website)) v.website = `https://${v.website}`;
  // Optional 法人番号 (corporations) or invoice registration number (sole proprietors), owner 2026-12-07
  const reg = parseRegNumber(text(fd, 'reg_number', 40), v.doc_kind === 'registry');
  if (reg?.error) return { error: 'regNumber' };
  return { v, reg };
}

/**
 * ご利用内容 (the simulator) and the paper roll. Returns { error } or { picked, items, hoursText, closedText,
 * paperRoll, paperQty, types, simState, expectedUsage }.
 */
export function readService(fd, category, options = {}) {
  // Rule B (owner, 2026-11-29): opening hours, and 1–5 machines each with 1–2 validation values. A shop chooses
  // 1〜3時間 or an amount above 1,200円; `options` ({ admin } or { extra }) lets Suzue's correction set any amount
  // (owner, 2026-12-24)
  // A visit pattern longer than 3 hours may have 1,200円 (owner, 2026-12-24)
  const longVisits = longCovers(String(fd.get('open_time') || ''), String(fd.get('close_time') || ''), simTypes(fd));
  const picked = valueItems(fd, { ...options, hotel: category === 'hotel', extra: [...(options.extra || []), ...longVisits] });
  if (!picked) return { error: 'discounts' };
  // 全額無料 is for hotels only (owner, 2026-12-22); the form offers it only to them, the server checks it too
  if (category !== 'hotel' && picked.items.some((m) => m.values.includes(FULL))) return { error: 'discounts' };
  const { items } = picked;
  // Opening hours by period (owner, 2026-12-06). They are kept only when their longest period is the one
  // the values were calculated with; otherwise the record shows the single opening and closing time.
  const pad = (x) => String(x).padStart(5, '0');
  const sched = cleanSchedule(String(fd.get('schedule') || ''));
  const long = sched && longestPeriod(sched);
  const schedOk = Boolean(long) && pad(long.open) === pad(picked.open) && pad(long.close) === pad(picked.close);
  const hoursText = (schedOk && scheduleText('ja', sched).slice(0, 300)) || `${picked.open}〜${picked.close}`;
  // Closed days the day rows cannot say (元日, 毎月第3水曜日) are added as the shop typed them (owner, 2026-12-07)
  const closedNote = text(fd, 'closed_note', 100);
  const closedText = [schedOk ? closedDaysText('ja', sched) : '', closedNote].filter(Boolean).join('、');
  // Paper roll sets with quantities (owner, 2026-12-10), at least one set; kept as Japanese text for Amano
  const paperQty = parsePaperQty(text(fd, 'paper_roll', 20));
  if (!paperQty) return { error: 'required' };
  const types = simTypes(fd);
  // The simulator entries as saved, so a correction or a re-submission opens with the same settings (owner, 2026-12-09)
  const simState = {
    periods: schedOk ? sched : null,
    open: picked.open,
    close: picked.close,
    closedNote,
    types,
    machines: items.map((m) => m.values),
  };
  return { picked, items, hoursText, closedText, paperRoll: paperText(paperQty, PAPER_NAMES()), paperQty, types, simState, expectedUsage: customers(fd) };
}

/** Amounts in yen on the machines of Suzue's correction (revision.sim.machines), for its re-submission. */
export const correctionAmounts = (revision) =>
  (Array.isArray(revision?.sim?.machines) ? revision.sim.machines : []).flat().filter((v) => Number.isInteger(v) && v > 0);

/** Consents of step 5. */
export const consented = (fd) => fd.get('terms') === 'on' && fd.get('privacy') === 'on' && fd.get('antisocial') === 'on';

/** The proof document: { bytes, kind }, null when none was chosen, or { error: 'file' }. */
export async function readDoc(fd) {
  const file = fd.get('document');
  if (!file || typeof file === 'string' || file.size === 0) return null;
  if (file.size > MAX_DOC_BYTES) return { error: 'fileSize' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffDoc(bytes);
  // A file whose content is not a PDF, JPEG or PNG (a renamed or damaged file): the message says it could not be
  // read, not that it is missing (test 2026-12-23)
  return kind ? { bytes, kind } : { error: 'fileRead' };
}

/** Optional logo in step 6 (owner, 2026-12-07): PNG, JPEG or WebP up to 2 MB. */
export async function readLogo(fd) {
  const logoFile = fd.get('logo');
  if (!logoFile || typeof logoFile === 'string' || logoFile.size === 0) return null;
  if (logoFile.size > LOGO_MAX_BYTES) return { error: 'logo' };
  const bytes = new Uint8Array(await logoFile.arrayBuffer());
  const kind = sniffLogo(bytes);
  return kind ? { bytes, kind } : { error: 'logo' };
}

/** A hotel's card (owner, 2026-12-22): free or paid with its price per night, check-in/out; nothing for other shops. */
const readHotel = (fd) =>
  fd.get('sign_stay') !== null ? { stay: text(fd, 'sign_stay', 5), night: text(fd, 'sign_night', 10), check_in: text(fd, 'sign_check_in', 5), check_out: text(fd, 'sign_check_out', 5) } : {};

/** Text of the information sheet as the shop left it under its consent (owner, 2026-12-07). */
export const readSign = (fd) =>
  fd.get('permission_b') === 'on'
    ? { name: text(fd, 'sign_name', 100), line: text(fd, 'sign_line', 100), phone: normalizePhone(text(fd, 'sign_phone', 30)), hours: text(fd, 'sign_hours', 300), closed: text(fd, 'sign_closed', 100), benefit: text(fd, 'sign_benefit', 200), comment: text(fd, 'sign_comment', 200), heading: text(fd, 'sign_heading', 20), ...readHotel(fd) }
    : null;

/**
 * A hotel that asked for the car park sign answers its guests' parking: free, or paid with the price per night
 * (owner, 2026-12-22). The form asks it; the server checks it too (test 2026-12-23). Returns { error } or null.
 */
export function signProblem(sign, category) {
  if (!sign || category !== 'hotel') return null;
  if (sign.stay === 'free') return null;
  if (sign.stay === 'paid' && /^[1-9]\d{0,5}$/.test(sign.night || '')) return null;
  return { error: 'required' };
}

/** sha256 of a re-submission link's token; only the hash is stored (owner, 2026-12-09). */
export const tokenHash = (token) => createHash('sha256').update(String(token)).digest('hex');

/** The application waiting for this re-submission link, or null when the link is unknown, used or expired. */
export async function partnerForToken(admin, token, today) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(String(token || ''))) return null;
  const { data } = await admin.from('partners').select('*').eq('resubmit_token_hash', tokenHash(token)).eq('status', 'applied').maybeSingle();
  if (!data || !data.resubmit_until || data.resubmit_until < today) return null;
  return data;
}

/**
 * The application as the form shows it (owner, 2026-12-09): the field values by input name and the
 * simulator entries, from the partner row and its application request. Used for Suzue's correction and as
 * the starting point of the re-submission form.
 */
export function applicationSnapshot(p, req) {
  const fields = {
    store: p.name || '',
    company: p.company_name || '',
    category: p.category || '',
    representative: p.representative || '',
    postal_code: p.postal_code || '',
    address: p.address || '',
    public_phone: p.public_phone || p.phone || '',
    website: p.website || '',
    contact: p.contact_name || '',
    phone: p.phone || '',
    email: p.email || '',
    invoice_email: p.invoice_email || '',
    billing_postal_code: p.billing_postal_code || '',
    billing_address: p.billing_address || '',
    paper_roll: paperQtyOf(req?.paper_roll, PAPER_NAMES()),
    doc_kind: p.doc_kind || '',
    reg_number: p.reg_number || '',
    permission_a: Boolean(p.permission_a),
    permission_b: Boolean(p.permission_b),
    ticket_name: p.ticket_name || '',
    sign_comment: p.sign_sheet?.comment || '',
    sign_stay: p.sign_sheet?.stay || '',
    sign_night: p.sign_sheet?.night || '',
    sign_check_in: p.sign_sheet?.check_in || '',
    sign_check_out: p.sign_sheet?.check_out || '',
  };
  const st = req?.sim_state;
  const sim = {
    periods: st?.periods || null,
    open: st?.open || p.open_time || '',
    close: st?.close || p.close_time || '',
    closedNote: st?.closedNote || '',
    types: st?.types || req?.sim_types || null,
    machines: st?.machines || (req?.items || []).map((m) => (Array.isArray(m?.values) ? m.values : [])).filter((m) => m.length),
    category: fields.category,
    paper: fields.paper_roll,
  };
  return { fields, sim };
}

/** Field names Suzue can correct, with the label key of programText().f (or of the form's other texts). */
export const EDIT_FIELDS = ['store', 'company', 'category', 'representative', 'postal_code', 'address', 'public_phone', 'website', 'contact', 'phone', 'email', 'paper_roll'];
