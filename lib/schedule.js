// Opening hours of a partner shop as a list of periods (owner, 2026-12-06): a shop can enter a lunch
// break, different hours by weekday and its hours on public holidays. Each period is
// { days: ['mon', …, 'hol'], open: 'HH:MM', close: 'HH:MM' }; a closing time at or before the opening time
// is the next day. The simulator calculates with the longest period.
export const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun', 'hol'];
export const MAX_PERIODS = 16; // two times on each of the 8 day rows

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const minutes = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

/** Length of a period in minutes; open = close is a whole day. 0 when a time is missing. */
export function periodMinutes(p) {
  if (!TIME.test(p?.open || '') || !TIME.test(p?.close || '')) return 0;
  return (minutes(p.close) - minutes(p.open) + 1440) % 1440 || 1440;
}

/** The longest complete period (the first one when several are equally long), or null. */
export function longestPeriod(periods) {
  let best = null;
  for (const p of periods || []) {
    const len = periodMinutes(p);
    if (len > 0 && (!best || len > periodMinutes(best))) best = p;
  }
  return best;
}

/** Periods from a form field (JSON text or a list): only complete ones with at least one day, or null. */
export function cleanSchedule(raw) {
  let list = raw;
  if (typeof raw === 'string') {
    try {
      list = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(list) || !list.length || list.length > MAX_PERIODS) return null;
  const out = [];
  for (const p of list) {
    const days = Array.isArray(p?.days) ? DAYS.filter((d) => p.days.includes(d)) : [];
    if (!days.length || !periodMinutes(p)) return null;
    out.push({ days, open: p.open, close: p.close });
  }
  return out;
}

const NAMES = {
  ja: { mon: '月', tue: '火', wed: '水', thu: '木', fri: '金', sat: '土', sun: '日', hol: '祝', to: '〜', and: '・', gap: ' ', or: '／', next: '、', none: '' },
  en: { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun', hol: 'Holidays', to: '–', and: ', ', gap: ' ', or: ' / ', next: '; ', none: '' },
  zh: { mon: '周一', tue: '周二', wed: '周三', thu: '周四', fri: '周五', sat: '周六', sun: '周日', hol: '节假日', to: '〜', and: '、', gap: ' ', or: '／', next: '；', none: '' },
};
export const dayName = (lang, d) => (NAMES[lang] || NAMES.ja)[d];

/** "月〜金" for three or more days in a row, "月・水" otherwise. */
function dayList(lang, days) {
  const n = NAMES[lang] || NAMES.ja;
  const idx = DAYS.map((d, i) => (days.includes(d) ? i : -1)).filter((i) => i >= 0);
  const runs = [];
  for (const i of idx) {
    const last = runs[runs.length - 1];
    // Public holidays are never folded into a run of weekdays
    if (last && last[1] === i - 1 && DAYS[i] !== 'hol') last[1] = i;
    else runs.push([i, i]);
  }
  return runs.map(([a, b]) => (b - a >= 2 ? `${n[DAYS[a]]}${n.to}${n[DAYS[b]]}` : b > a ? `${n[DAYS[a]]}${n.and}${n[DAYS[b]]}` : n[DAYS[a]])).join(n.and);
}

/** One line for the shop's record: "月〜金 09:00〜12:30／15:00〜20:00、土 09:00〜14:00". Empty when no periods. */
export function scheduleText(lang, periods) {
  const n = NAMES[lang] || NAMES.ja;
  const list = cleanSchedule(periods);
  if (!list) return '';
  // Days with the same set of periods are written together
  const byDay = DAYS.map((d) => [d, list.filter((p) => p.days.includes(d)).sort((a, b) => a.open.localeCompare(b.open)).map((p) => `${p.open}${n.to}${p.close}`).join(n.or)]).filter(([, t]) => t);
  const groups = [];
  for (const [d, t] of byDay) {
    const g = groups.find((x) => x.t === t);
    if (g) g.days.push(d);
    else groups.push({ t, days: [d] });
  }
  const all = groups.length === 1 && groups[0].days.length === DAYS.length;
  return groups.map((g) => (all ? g.t : `${dayList(lang, g.days)}${n.gap}${g.t}`)).join(n.next);
}

/** Days without any period (the shop is closed), as text: "日・祝". Empty when open every day. */
export function closedDaysText(lang, periods) {
  const list = cleanSchedule(periods);
  if (!list) return '';
  const closed = DAYS.filter((d) => !list.some((p) => p.days.includes(d)));
  return closed.length ? dayList(lang, closed) : '';
}
