// Step 2 of the partner form, 割引サービスの内容 (owner, 2026-12-24): the shop describes itself in three answers
// and the form sets the buttons of the QR discount ticket machine from them; the visitors a month are asked
// after that, for the monthly estimate.
//   cover: 'all' (the shop pays the whole fee) | 'part' (up to an amount)
//   cond:  'come' (every customer) | 'buy' (customers who spend an amount or more)
//   time:  'same' | 'diff' | 'any' (any length while the shop is open); asked only when cover is 'all' (not an
//          owner decision: an amount does not depend on the time)
// The answers are kept as the same list of types the requests always carried (h, n, pick, all, basis, buy), so the
// admin pages, the Amano email, the sign card and the ticket sample read them as before.
import { stayFee, parseTime, windowFee } from './partner-rate.js';
import { FREE_MINUTES } from './fees.js';
import { valueChoices, hotelStays, FULL } from './value-items.js';

export const cleanBuy = (v) => (/^\d{1,7}$/.test(String(v ?? '')) && Number(v) > 0 ? String(Number(v)) : '');

const okCount = (n) => Number.isInteger(n) && n >= 1 && n <= 99999;

/** The three answers that a saved list of types stands for; empty answers for no list. */
export function answersOf(types) {
  const list = Array.isArray(types) ? types.filter(Boolean) : [];
  if (!list.length) return { cover: '', cond: '', time: '' };
  const part = list.every((ty) => ty.basis === 'fixed');
  const cond = list.some((ty) => cleanBuy(ty.buy)) ? 'buy' : 'come';
  if (part) return { cover: 'part', cond, time: '' };
  return { cover: 'all', cond, time: list.some((ty) => ty.all === true) ? 'any' : list.length > 1 ? 'diff' : 'same' };
}

/**
 * A saved list of types as the answers can hold it, so that the buttons of a saved application or setting never
 * change when it is opened. A hotel's list is not touched. For a shop:
 *   - visits by time are the whole-fee answer when every line has the same button, the fee of the longest stay.
 *     The form saves that button as each line's `pick`; a line saved before 2026-12-24 has no `pick` and had the
 *     button of its own visit (1 hour 400円 and 3 hours 1,200円 were two buttons).
 *   - any other list (lines with different buttons, an amount the shop picked itself, or visits by time next to
 *     fixed amounts) becomes amounts, each with the value its button had.
 */
export function openTypes(types, open, close, { hotel = false, admin = false, extra = [] } = {}) {
  const list = Array.isArray(types) ? types.filter(Boolean) : [];
  if (hotel || !list.length) return list;
  const steps = valueChoices(open, close, { admin, extra });
  // Without opening hours no fee can be worked out: the lines stay as they are
  if (!steps.length) return list;
  const start = parseTime(open);
  const total = windowFee(open, close);
  const windowMin = (parseTime(close) - start + 1440) % 1440 || 1440;
  // The button a visit by time had on its own: the fee of the visit, never more than opening to closing
  const own = (ty) => {
    const cost = stayFee(start, ty.all === true ? windowMin : Number(ty.h) * 60);
    const cover = steps.find((v) => v >= cost) ?? steps[steps.length - 1];
    return [...steps].reverse().find((v) => v <= Math.min(cover, total)) ?? cover;
  };
  const stays = list.filter((ty) => ty.basis !== 'fixed');
  const button = (ty) => (Number.isInteger(ty.pick) ? ty.pick : own(ty));
  const top = Math.max(0, ...stays.map(own));
  if (stays.length === list.length && stays.every((ty) => button(ty) === top)) {
    const whole = stays.find((ty) => ty.all === true);
    // Any length while open is one line: its visitors are all the visitors
    if (whole) return [{ ...whole, h: '1', pick: null, n: stays.length > 1 ? String(stays.reduce((a, ty) => a + (Number(ty.n) || 0), 0)) : whole.n }];
    return stays.map((ty) => ({ ...ty, pick: null }));
  }
  return list.map((ty) => (ty.basis === 'fixed' ? ty : { ...ty, h: '1', all: false, basis: 'fixed', pick: button(ty), buy: cleanBuy(ty.buy) }));
}

/**
 * The calculation of step 2. A hotel keeps its own rule (owner, 2026-12-24): each stay gets the smallest of
 * 1泊〜4週間 that covers it, else 全額無料, and the hotel may pick another.
 * A shop (owner, 2026-12-24):
 *   - the whole fee: one button, the fee of the longest stay entered from opening (everyone 1 hour = 400円;
 *     1 hour and 3 hours = one 1,200円 button), never more than the fee from opening to closing; any length while
 *     open = the fee from opening to closing. A customer is billed the real fee of the stay, at most the button.
 *   - part of the fee: the amount chosen, one button for each different amount.
 * `needBuy`: the answer is 'buy', so a row counts only with its purchase amount.
 */
export function simRows(types, { open, close, hotel = false, admin = false, extra = [], needBuy = false } = {}) {
  const total = windowFee(open, close);
  const steps = valueChoices(open, close, { admin, hotel, extra });
  const stays = hotel ? hotelStays(open, close) : [];
  const ready = steps.length > 0;
  const max = ready ? steps[steps.length - 1] : 0;
  const start = parseTime(open);
  const windowMin = ready ? (parseTime(close) - start + 1440) % 1440 || 1440 : 0;
  const bought = (ty) => !needBuy || hotel || Boolean(cleanBuy(ty.buy));
  let rows = types.map((ty) => {
    const n = Number(ty.n);
    // An amount: no visit time; it starts at the smallest one (1 hour) so the line is complete
    if (ty.basis === 'fixed') {
      const value = ty.pick != null && ty.pick !== FULL && steps.includes(ty.pick) ? ty.pick : ready ? steps[0] : 0;
      const set = ready && bought(ty);
      const done = set && okCount(n);
      return { ...ty, fixed: true, minutes: 0, count: n, cost: value, cover: value, free: false, suggested: null, value, per: value, over: false, set, done, total: done ? n * value : 0 };
    }
    const minutes = ty.all ? windowMin : ty.h === '' ? 0 : Number(ty.h) * 60;
    // A visit inside the free time costs nothing, so it needs no button
    const free = minutes > 0 && minutes <= FREE_MINUTES;
    const cost = ready && minutes > 0 && !free ? stayFee(start, minutes) : 0;
    const cover = cost > 0 ? steps.find((v) => v >= cost) ?? max : 0;
    // Never more than the fee from opening to closing (owner, 2026-12-02)
    const capped = cost > 0 ? [...steps].reverse().find((v) => v <= Math.min(cover, total)) ?? cover : 0;
    const suggested = hotel ? stays.find((x) => x.value >= cost)?.value ?? FULL : capped;
    const picked = (ty.pick === FULL && hotel) || (ty.pick != null && ty.pick !== FULL && steps.includes(ty.pick));
    const value = hotel && picked ? ty.pick : suggested;
    // A hotel above the suggestion (owner, 2026-12-06: warn, do not block): the most it can pay per guest is the
    // value itself; otherwise at most the value and never more than the fee of the stay
    const over = hotel && value !== FULL && suggested !== FULL && value > suggested;
    const per = value === FULL ? cost : over ? value : Math.min(value, cost);
    const set = (cost > 0 || (ready && free)) && bought(ty);
    const done = set && okCount(n);
    return { ...ty, minutes, count: n, cost, cover, free, suggested, value, per, over, set, done, total: done ? n * per : 0 };
  });
  if (!hotel) {
    // One button for the whole fee: the fee of the longest stay entered
    const shared = Math.max(0, ...rows.filter((r) => !r.fixed && !r.free && r.cost > 0).map((r) => r.suggested));
    rows = rows.map((r) => {
      if (r.fixed || r.free || !(r.cost > 0)) return r;
      const per = Math.min(shared, r.cost);
      return { ...r, value: shared, per, total: r.done ? r.count * per : 0 };
    });
  }
  return { rows, steps, stays, total, ready, max, start, windowMin };
}
