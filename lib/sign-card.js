import { minutesForValue } from './partner-rate.js';

// Text of the partner card on the car park map sign (owner, 2026-12-16): the discounts with their purchase
// condition, the opening hours as rows of days and times, and type sizes that keep every line inside the
// card's 170 x 110 mm. Plain functions, shared by the application preview and the admin copy.

/** The website address as a URL to encode, or null while it is not a valid http(s) address. */
export function websiteUrl(text) {
  try {
    // Same as the server when it saves the application: an address without http(s):// gets https:// in front
    const raw = String(text || '').trim();
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : null;
  } catch {
    return null;
  }
}

/** 「税込1,000円以上お買い上げで」 for a purchase condition in yen (owner, 2026-12-16: tax included). */
export const conditionText = (buy) => `税込${Number(buy).toLocaleString('ja-JP')}円以上お買い上げで`;

/**
 * A purchase condition on two lines, so it can be printed larger (owner, 2026-12-22):
 * 「税込4,500円以上お買い上げで」 -> ['税込4,500円以上', 'お買い上げで'].
 */
export const condLines = (c) => {
  const m = String(c || '').match(/^(.*円以上)(.+)$/);
  return m ? [m[1], m[2]] : [String(c || '')];
};

/**
 * A discount in yen as the card prints it (owner, 2026-12-22): under 1,200円 with the daytime hours it pays,
 * 「400円割引（1時間分）」, 「800円割引（2時間分）」; from 1,200円 the yen alone, 「1,200円割引」. A value under 1,200円
 * that is not a whole number of daytime hours prints the yen alone.
 */
export function discountText(yen) {
  // A time ticket (owner, 2026-12-24): the hours, no yen, because the amount depends on the time of day
  if (/^t[1-3]$/.test(String(yen))) return `${String(yen).slice(1)}時間分の駐車料金を割引`;
  const v = Number(yen);
  const hours = minutesForValue(v) / 60;
  const text = `${v.toLocaleString('ja-JP')}円割引`;
  return v < 1200 && Number.isInteger(hours) && hours >= 1 ? `${text}（${hours}時間分）` : text;
}

/**
 * The saved benefit line as items: 「税込1,000円以上お買い上げで400円割引（1時間分）／駐車料金無料」 ->
 * [{ cond: '税込1,000円以上お買い上げで', label: '400円割引', note: '（1時間分）' }, { cond: '', label: '駐車料金無料', note: '' }].
 * The note in brackets at the end prints small on a second line (owner, 2026-12-22).
 */
export function benefitItems(text) {
  return String(text || '')
    .split('／')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      const m = x.match(/^(.*お買い上げで)(.+)$/);
      const [cond, rest] = m ? [m[1], m[2]] : ['', x];
      const n = rest.match(/^(.+?)(（[^（）]+）)$/);
      return n ? { cond, label: n[1], note: n[2] } : { cond, label: rest, note: '' };
    });
}

/**
 * The hours as the card prints them, one row per line: { day, time } where a line starts with days and a
 * time (「月〜金 09:00〜12:30」), { day: '', time } for a time alone, { wide } for any other line the shop
 * wrote (「カット最終受付 18:30」).
 */
export function hoursRows(text) {
  return String(text || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => {
      if (/^\d{1,2}:\d{2}/.test(x)) return { day: '', time: x };
      const m = x.match(/^(\S+?)[\s:：]+(\d{1,2}:\d{2}.*)$/);
      return m ? { day: m[1], time: m[2] } : { wide: x };
    });
}

/**
 * The hours text the form proposes, from scheduleText('ja', …) (「月〜金 09:00〜12:30／15:00〜20:00、土 09:00〜14:00」):
 * one line per day group, a second period of the same days on its own line under the first.
 */
export function hoursLines(schedule) {
  return String(schedule || '')
    .split('、')
    .filter(Boolean)
    .flatMap((group) => {
      const m = group.match(/^(\S+)\s+(.+)$/);
      const day = m && !/^\d/.test(group) ? m[1] : '';
      const times = (day ? m[2] : group).split('／');
      return times.map((t, i) => (i === 0 && day ? `${day} ${t}` : t));
    })
    .join('\n');
}

/** Width of a text in em: full-width characters 1, others (digits, letters, colons) about 0.56. */
export function emWidth(text) {
  let w = 0;
  for (const ch of String(text || '')) w += ch.charCodeAt(0) < 0x2000 ? 0.56 : 1;
  return w;
}

/** Largest size (in the card's width units) at most `max` that fits `width` units across. */
export const fitSize = (text, width, max) => Math.min(max, width / Math.max(emWidth(text), 1));

// Card proportions in percent of its width (680 units = 100): the hours area and the discount panel
const HOURS_W = 52;
const HOURS_H = 21;
const PANEL_W = 30;
const PANEL_H = 26;

/** Type size of the hours, in percent of the card's width: the largest that fits every row and line. */
export function hoursSize(rows) {
  const across = Math.max(1, ...rows.map((r) => (r.wide != null ? emWidth(r.wide) : emWidth(r.day) + (r.day ? 0.7 : 0) + emWidth(r.time))));
  return Math.min(4.5, HOURS_W / across, HOURS_H / (Math.max(rows.length, 1) * 1.3));
}

/** Type sizes of the discount panel, in percent of the card's width: { cond, label, note } for each item. */
export function offerSizes(items) {
  const big = items.length > 2 ? 5 : 6;
  const label = Math.min(big, ...items.map((i) => fitSize(i.label, PANEL_W, big)));
  const cond = Math.min(3, ...items.filter((i) => i.cond).flatMap((i) => condLines(i.cond)).map((t) => fitSize(t, PANEL_W, 3)));
  const note = Math.min(3, ...items.filter((i) => i.note).map((i) => fitSize(i.note, PANEL_W, 3)));
  // Everything must also fit the panel's height under its heading, gaps included (owner, 2026-12-23, option A:
  // two discounts with their conditions were cut off at the bottom): about 26 of the card's width units
  const lines = items.reduce((a, i) => a + (i.cond ? condLines(i.cond).length : 0), 0);
  const notes = items.filter((i) => i.note).length;
  const height = items.length * label * 1.2 + lines * cond * 1.2 + notes * note * 1.2 + 1.2 * Math.max(items.length - 1, 0);
  const k = height > PANEL_H ? PANEL_H / height : 1;
  return { label: label * k, cond: cond * k, note: note * k };
}
