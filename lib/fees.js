// 駐車料金の計算（料金シミュレーター）
//
// Rules (owner, 2026-12-01: rule A, matches the current pay machine; Amano asked to confirm it):
// - Japan Standard Time. Dates/times are treated as JST wall-clock minutes (Japan has no DST).
// - 昼間 08:00–22:00: 100円 / 20分, 最大 1,200円 per daytime band. For a stay that starts on or after
//   2027-02-02 the daytime unit is 15分 (owner, 2026-12-01); the caps and the night rate do not change.
// - 夜間 22:00–08:00: 100円 / 60分, 最大 600円 per night band.
// - Units are counted from the entry time, without restarting at 8:00 or 22:00. Each unit is charged
//   at the rate of the period in which it starts (a night unit begun at 7:59 runs to 8:59 at the
//   night price). Example at today's rates: 2:59 to 11:33 = night 600円 (max) + day 8:59 to 11:33,
//   8 units 800円 = 1,400円, as the current machine charges.
// - The maximum applies to the units that start in each period (each daytime, each night).
// - Free time, by arrival date (owner 2026-11-17): ticket system until 2027-02-01 = 入庫後5分以内無料;
//   ticketless system from 2027-02-02 = 入庫後20分以内無料. A longer stay is charged from the start.

export const RATES = {
  day: { kind: '昼間', start: 8 * 60, end: 22 * 60, unit: 20, price: 100, cap: 1200 },
  night: { kind: '夜間', unit: 60, price: 100, cap: 600 },
};

// Stays longer than this are allowed but must be reported to the AMS support centre in advance
// (owner, 2026-11-26). The simulator calculates any range of dates; there is no upper limit.
export const REPORT_HOURS = 48;
// Daytime unit for arrivals from 2027-02-02 (ticketless system).
export const NEW_DAY_UNIT = 15;
export const FREE_MINUTES = 20;
export const OLD_FREE_MINUTES = 5;
// Equipment replacement works: no hourly charge from the first date until just before the second, as the news
// article `slug` (lib/news.js) says. The calculator shows a note for a stay that touches them.
export const WORKS = { from: '2027-01-29', until: '2027-02-02', slug: 'equipment-replacement-2027' };
export const TICKETLESS_FROM = Date.UTC(2027, 1, 2) / 60000; // 2027-02-02 00:00 JST, in the same wall-clock minutes

/** Free minutes for a stay that starts at `start` (minutes since epoch, JST wall clock). */
export const freeMinutesFor = (start) => (start >= TICKETLESS_FROM ? FREE_MINUTES : OLD_FREE_MINUTES);

/** Rates for a stay that starts at `start`: 100円 / 15分 in the daytime from 2027-02-02, 20分 before. */
export const ratesFor = (start) =>
  start >= TICKETLESS_FROM ? { ...RATES, day: { ...RATES.day, unit: NEW_DAY_UNIT } } : RATES;

/** Convert "YYYY-MM-DD" + hour + minute to minutes since 1970-01-01 (JST wall clock). */
export function toMinutes(date, hour, minute) {
  const parts = String(date || '').split('-').map(Number);
  const h = Number(hour);
  const m = Number(minute);
  if (parts.length !== 3 || parts.some(Number.isNaN) || Number.isNaN(h) || Number.isNaN(m)) return NaN;
  if (h < 0 || h > 23 || m < 0 || m > 59) return NaN;
  // A year still being typed ("0002", "0202") is not a date yet.
  if (parts[0] < 1000) return NaN;
  return Date.UTC(parts[0], parts[1] - 1, parts[2]) / 60000 + h * 60 + m;
}

/** Minutes since epoch → { date: 'YYYY-MM-DD', hour: 'HH', minute: 'MM' } */
export function fromMinutes(t) {
  const d = new Date(t * 60000);
  return {
    date: d.toISOString().slice(0, 10),
    hour: String(d.getUTCHours()).padStart(2, '0'),
    minute: String(d.getUTCMinutes()).padStart(2, '0'),
  };
}

/** The period (day 8:00-22:00 or night 22:00-8:00) that minute t falls in, with its bounds. */
function periodAt(t) {
  const base = Math.floor(t / 1440) * 1440;
  const m = t - base;
  if (m >= 480 && m < 1320) return { key: 'day', s0: base + 480, e0: base + 1320 };
  if (m >= 1320) return { key: 'night', s0: base + 1320, e0: base + 1920 };
  return { key: 'night', s0: base - 120, e0: base + 480 };
}

/**
 * Calculate the parking fee between two times (minutes since epoch, JST wall clock).
 * Returns { error } or { total, day, night, dayMinutes, nightMinutes, minutes, rows }.
 */
export function calculateFee(start, end) {
  if (Number.isNaN(start) || Number.isNaN(end)) return { error: 'invalid' };
  if (end <= start) return { error: 'order' };

  const rates = ratesFor(start);
  const rows = [];
  let t = start;
  while (t < end) {
    const { key, s0, e0 } = periodAt(t);
    const rate = rates[key];
    // Units that start in this period, counted from the entry time.
    const units = Math.ceil((Math.min(e0, end) - t) / rate.unit);
    const last = rows[rows.length - 1];
    const next = t + units * rate.unit;
    if (last && last.s0 === s0) {
      last.units += units;
      last.end = Math.min(next, end);
    } else rows.push({ key, kind: rate.kind, s0, start: t, end: Math.min(next, end), units });
    t = next;
  }
  let day = 0;
  let night = 0;
  let dayMinutes = 0;
  let nightMinutes = 0;
  for (const r of rows) {
    const rate = rates[r.key];
    const raw = r.units * rate.price;
    r.yen = Math.min(raw, rate.cap);
    r.capped = raw > rate.cap;
    r.minutes = r.end - r.start;
    delete r.s0;
    if (r.key === 'day') {
      day += r.yen;
      dayMinutes += r.minutes;
    } else {
      night += r.yen;
      nightMinutes += r.minutes;
    }
  }

  const freeMinutes = freeMinutesFor(start);
  if (end - start <= freeMinutes) {
    return { total: 0, day: 0, night: 0, dayMinutes, nightMinutes, minutes: end - start, free: true, freeMinutes,
      rows: rows.map((r) => ({ ...r, yen: 0, capped: false })) };
  }
  return { total: day + night, day, night, dayMinutes, nightMinutes, minutes: end - start, rows,
    long: end - start > REPORT_HOURS * 60 };
}

const WEEKDAYS = {
  ja: ['日', '月', '火', '水', '木', '金', '土'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  zh: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'],
};
const pad = (n) => String(n).padStart(2, '0');

export function formatDateTime(t, lang = 'ja') {
  const d = new Date(t * 60000);
  const md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}`;
  const wd = (WEEKDAYS[lang] || WEEKDAYS.ja)[d.getUTCDay()];
  const hm = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  return lang === 'en' ? `${wd} ${md} ${hm}` : `${md}（${wd}）${hm}`;
}

export function formatTime(t) {
  const d = new Date(t * 60000);
  return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

const DURATION = {
  ja: { d: (n) => `${n}日`, h: (n) => `${n}時間`, m: (n) => `${n}分`, sep: '' },
  en: { d: (n) => `${n} ${n === 1 ? 'day' : 'days'}`, h: (n) => `${n} h`, m: (n) => `${n} min`, sep: ' ' },
  zh: { d: (n) => `${n}天`, h: (n) => `${n}小时`, m: (n) => `${n}分钟`, sep: '' },
};

export function formatDuration(m, lang = 'ja') {
  const f = DURATION[lang] || DURATION.ja;
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  const parts = [];
  if (days) parts.push(f.d(days));
  if (hours) parts.push(f.h(hours));
  if (mins || !parts.length) parts.push(f.m(mins));
  return parts.join(f.sep);
}

export const yen = (n) => n.toLocaleString('ja-JP');
