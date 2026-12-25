// What the shop already answered for its map sign card, kept on the re-submission form (owner, 2026-12-25: the shop
// only checks the page, ticks the three consents and sends). Suzue's correction wins: a line of the card is kept only
// while the entry it is drawn from is the one the shop sent (store name, phone for customers, opening hours, closed
// days, 業種). Used by the re-submission page and by the preview on Suzue's correction form.
import { cardLines, CARD_LINES, CLINIC_WHO, OTHER_LINE } from './content/card-lines.js';
import { cleanSchedule, scheduleText, closedDaysText } from './schedule.js';
import { hoursLines } from './sign-card.js';
import { normalizePhone } from './phone.js';

const nl = (v) => String(v ?? '').replace(/\r\n?/g, '\n').trim();
const hoursOf = (x) => JSON.stringify({ open: x?.open || '', close: x?.close || '', periods: cleanSchedule(x?.periods) || null });
const phoneOf = (v) => normalizePhone(String(v || '')) || String(v || '').trim();

/**
 * `sheet`: the card the shop sent (partners.sign_sheet); `base`: applicationSnapshot() of the application;
 * `now`: the entries after Suzue's correction ({ store, public_phone, category, sim }).
 * Returns { kind, who, edits } for the form: the business line picked under the 業種, the clinic heading, and the
 * card lines the shop wrote over (name, phone, hours, closed, line), only where they differ from what the form
 * proposes from the shop's own entries.
 */
export function keptSign(sheet, base, now) {
  const out = { kind: '', who: '', edits: {} };
  if (!sheet || !base) return out;
  const f = base.fields || {};
  const category = now.category || f.category;
  if (category === f.category && category !== 'hotel') {
    const line = nl(sheet.line);
    if (line && line !== OTHER_LINE && cardLines(category).includes(line)) out.kind = line;
    else if (line && category === 'other') out.edits.line = line;
    else if (line && CARD_LINES[category]) {
      out.kind = OTHER_LINE;
      out.edits.line = line;
    }
    if (category === 'medical' && CLINIC_WHO.includes(sheet.heading)) out.who = sheet.heading;
  }
  // The text the form proposed from the shop's entries; a line the shop changed is kept while its entry is the same
  const sim = base.sim || {};
  const periods = cleanSchedule(sim.periods);
  const proposed = {
    name: nl(f.store),
    phone: phoneOf(f.public_phone),
    hours: sim.open && sim.close ? hoursLines(scheduleText('ja', periods)) || `${sim.open}〜${sim.close}` : '',
    closed: [periods ? closedDaysText('ja', periods) : '', sim.closedNote || ''].filter(Boolean).join('、'),
  };
  const sameHours = hoursOf(now.sim) === hoursOf(sim);
  const same = {
    name: nl(now.store) === nl(f.store),
    phone: phoneOf(now.public_phone) === phoneOf(f.public_phone),
    hours: sameHours && category !== 'hotel',
    closed: sameHours && (now.sim?.closedNote || '') === (sim.closedNote || '') && category !== 'hotel',
  };
  for (const k of ['name', 'phone', 'hours', 'closed']) {
    const v = k === 'phone' ? phoneOf(sheet[k]) : nl(sheet[k]);
    if (same[k] && sheet[k] != null && v !== proposed[k]) out.edits[k] = v;
  }
  return out;
}
