// Automatic pre-check of an application, shown to Suzue beside the review (owner, 2026-12-09).
// Two kinds of flag: another partner with the same email, phone or name, and machine settings that do
// not follow from the customer types the shop entered (the same warnings the simulator gives; they never block).
import { stayFee, parseTime, windowFee } from './partner-rate.js';
import { FREE_MINUTES } from './fees.js';
import { valueSteps, FULL, FULL_SUGGEST_ABOVE, isTime, suggestValue, valueOrder } from './value-items.js';

const digits = (s) => String(s || '').replace(/\D/g, '');
// The 13 digits of a 法人番号 or of an invoice number (T + the same 13 digits for a corporation)
const regKey = (s) => (digits(s).length === 13 ? digits(s) : '');
// Name without spaces and the company-form words, full-width folded (株式会社 ABC = ABC株式会社)
export const nameKey = (s) =>
  String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/株式会社|有限会社|合同会社|\(株\)|\(有\)|\s|・|-/g, '');

/**
 * Other partners that share the email, a phone number, the name or the corporate / invoice registration number;
 * rejected ones too, with the date and reason of the rejection (owner, 2026-12-09; number, date and reason 2026-12-22).
 */
export function duplicates(p, others) {
  const out = [];
  const phones = [p.phone, p.public_phone].map(digits).filter((x) => x.length >= 10);
  for (const o of others || []) {
    if (o.id === p.id) continue;
    const match = [];
    if (p.email && o.email && p.email.toLowerCase() === o.email.toLowerCase()) match.push('email');
    if (phones.length && [o.phone, o.public_phone].map(digits).some((x) => phones.includes(x))) match.push('phone');
    if (nameKey(p.name) && nameKey(p.name) === nameKey(o.name)) match.push('name');
    if (regKey(p.reg_number) && regKey(p.reg_number) === regKey(o.reg_number)) match.push('reg');
    if (match.length)
      out.push({ id: o.id, name: o.name, code: o.partner_code, status: o.status, match, rejectedAt: o.rejected_at || null, reason: o.review_note || null });
  }
  return out;
}

/**
 * The value each customer type needs, as the simulator suggests it: the smallest value at or above the fee
 * of the visit from opening, never more than the fee for the whole opening hours, 全額無料 above 8,400円.
 * A visit inside the free time needs no button.
 */
export function neededValues(open, close, types) {
  const start = parseTime(open);
  // The shop's choices (1, 2, 3 hours, amounts above 1,200円; owner 2026-12-24), as the simulator showed them
  const steps = valueSteps(open, close);
  if (Number.isNaN(start) || !steps.length || !Array.isArray(types) || !types.length) return null;
  const total = windowFee(open, close);
  const windowMin = (parseTime(close) - start + 1440) % 1440 || 1440;
  const out = [];
  for (const ty of types) {
    // A fixed amount (owner, 2026-12-15): the shop's chosen value is what it needs, else the smallest value
    if (ty.basis === 'fixed') {
      out.push((Number.isInteger(ty.pick) || isTime(ty.pick)) && steps.includes(ty.pick) ? ty.pick : steps[0]);
      continue;
    }
    const minutes = ty.all ? windowMin : Number(ty.h) * 60;
    if (!(minutes > FREE_MINUTES)) continue;
    const cost = stayFee(start, minutes);
    if (cost > FULL_SUGGEST_ABOVE) {
      out.push(FULL);
      continue;
    }
    out.push(suggestValue(steps, start, minutes, total));
  }
  return [...new Set(out)];
}

/**
 * Settings flags of one request: values higher than any customer type needs, 全額無料 that no type needs,
 * and more machines than the values need (two buttons per machine).
 * Returns { above: [values], full: bool, machines: { have, need } | null } or null without customer types.
 * A hotel's 全額無料 is not flagged: since 2026-12-22 it is offered to every hotel, whatever the stay (owner), so
 * the 8,400円 rule of 2026-12-02 no longer applies to it (test 2026-12-23).
 */
export function settingsFlags(open, close, types, items, category = null) {
  const need = neededValues(open, close, types);
  if (!need || !Array.isArray(items)) return null;
  const chosen = items.flatMap((m) => (Array.isArray(m?.values) ? m.values : []));
  const top = Math.max(0, ...need.filter((v) => v !== FULL).map(valueOrder));
  const above = [...new Set(chosen.filter((v) => v !== FULL && valueOrder(v) > top && !need.includes(FULL)))];
  const full = category !== 'hotel' && chosen.includes(FULL) && !need.includes(FULL);
  const needMachines = Math.max(Math.ceil(need.length / 2), 1);
  const machines = items.length > needMachines ? { have: items.length, need: needMachines } : null;
  return { above, full, machines };
}
