// Monthly contract cars (owner, 2026-12-01): Park Direct's contracts and 鈴江's own monthly customers.
//   active monthly contracts = active Park Direct cars + active 鈴江 cars
// A 鈴江 car that has become a Park Direct contract is deleted (2026-12-20), so it is counted once.
// Times car share and 鈴江's own car ('times', 'sze') are in the list too (2026-12-21), but the full-sign panel
// counts them in their own fields, not as monthly contracts.

export const SOURCES = ['parkdirect', 'suzue', 'times', 'sze'];
export const STATUSES = ['active', 'cancelled'];
const PANEL_SOURCES = ['parkdirect', 'suzue'];

const toHalf = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');

/**
 * A plate as Park Direct and 鈴江's list write it: 「足立 331 ら 1507」 (office, class, kana, number).
 * Returns { office, cls, kana, number } with the number as written, or null when it is not that shape.
 */
export function parsePlate(text) {
  const t = toHalf(text).replace(/\s+/g, ' ').trim();
  const m = /^(\S+?) ?([0-9][0-9A-Z]{1,2}) ?(\S) ?([0-9・.\-]{1,5})$/.exec(t);
  if (!m) return null;
  const digits = m[4].replace(/[^0-9]/g, '');
  if (!digits || digits.length > 4 || /[0-9]/.test(m[1])) return null;
  return { office: m[1], cls: m[2], kana: m[3], number: digits };
}

/** One key per plate: 「0020」 and 「20」 are the same number. Null when a part is missing. */
export function plateKey(car) {
  const { plate_office: o, plate_class: c, plate_kana: k, plate_number: n } = car || {};
  if (!o || !c || !k || !n) return null;
  return [toHalf(o).trim(), toHalf(c).trim().toUpperCase(), toHalf(k).trim(), String(Number(toHalf(n).replace(/[^0-9]/g, '')))].join('|');
}

export function plateText(car) {
  return [car?.plate_office, car?.plate_class, car?.plate_kana, car?.plate_number].filter(Boolean).join(' ');
}

/**
 * Counts and checks for the list.
 * duplicates: active cars whose plate is on more than one active row (e.g. a 鈴江 car that now has a
 * Park Direct contract and is not yet marked moved). Flagged only; nothing is changed.
 */
export function summarize(cars) {
  const list = cars || [];
  const active = list.filter((c) => c.status === 'active' && PANEL_SOURCES.includes(c.source || 'parkdirect'));
  const by = new Map();
  for (const c of active) {
    const k = plateKey(c);
    if (!k) continue;
    by.set(k, [...(by.get(k) || []), c.id]);
  }
  const duplicateIds = new Set([...by.values()].filter((ids) => ids.length > 1).flat());
  return {
    activeParkDirect: active.filter((c) => c.source === 'parkdirect').length,
    activeSuzue: active.filter((c) => c.source === 'suzue').length,
    active: active.length,
    cancelled: list.filter((c) => c.status === 'cancelled').length,
    noPlate: active.filter((c) => !plateKey(c)).map((c) => c.id),
    duplicateIds,
  };
}
