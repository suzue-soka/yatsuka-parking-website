// Step 2 of the partner form, 割引サービスの内容 (owner, 2026-12-24): the shop describes itself in three answers
// and the form sets the buttons of the QR discount ticket machine from them; the visitors a month are asked
// after that, for the monthly estimate.
//   cover: 'all' (the shop pays the whole fee) | 'part' (up to an amount)
//   cond:  'come' (every customer) | 'buy' (customers who spend an amount or more)
//   time:  'same' | 'diff' | 'any' (any length while the shop is open). With 'part' (owner, 2026-12-25): 'same' and
//          'diff' are stays too, each with the amount the shop pays, which the form proposes as the fee of that stay
//          and the shop may lower (`part: true` on the line, the amount as `pick`); 'any' is an amount that does
//          not depend on the time (a 'fixed' line), with more amounts if the shop adds them
// The answers are kept as the same list of types the requests always carried (h, n, pick, all, basis, buy), so the
// admin pages, the Amano email, the sign card and the ticket sample read them as before.
import { stayFee, parseTime, windowFee } from './partner-rate.js';
import { FREE_MINUTES } from './fees.js';
import { valueChoices, hotelStays, FULL } from './value-items.js';

export const cleanBuy = (v) => (/^\d{1,7}$/.test(String(v ?? '')) && Number(v) > 0 ? String(Number(v)) : '');

// What a number blank of a sentence keeps of what was typed (owner, 2026-12-25): the digits, full-width ones as
// digits; letters, signs, commas and spaces are dropped. `point` (the hours, where part of an hour becomes the
// next whole hour, owner 2026-12-06) also keeps the first decimal point, a full-width 「．」 or 「。」 as a point.
export const digitsOnly = (v, point = false) => {
  const text = String(v ?? '').replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  if (!point) return text.replace(/[^0-9]/g, '');
  const [whole, ...rest] = text.replace(/[．。]/g, '.').replace(/[^0-9.]/g, '').split('.');
  return rest.length ? `${whole}.${rest.join('')}` : whole;
};

const okCount = (n) => Number.isInteger(n) && n >= 1 && n <= 99999;

/** The three answers that a saved list of types stands for; empty answers for no list. */
export function answersOf(types) {
  const list = Array.isArray(types) ? types.filter(Boolean) : [];
  if (!list.length) return { cover: '', cond: '', time: '' };
  const cond = list.some((ty) => cleanBuy(ty.buy)) ? 'buy' : 'come';
  if (list.every((ty) => ty.basis === 'fixed')) return { cover: 'part', cond, time: 'any' };
  if (list.every((ty) => ty.part === true)) return { cover: 'part', cond, time: list.length > 1 ? 'diff' : 'same' };
  return { cover: 'all', cond, time: list.some((ty) => ty.all === true) ? 'any' : list.length > 1 ? 'diff' : 'same' };
}

/**
 * A saved list of types as the answers can hold it, so that the buttons of a saved application or setting never
 * change when it is opened. A hotel's list is not touched. For a shop:
 *   - visits by time are the whole-fee answer when every line has the button of its own visit (1 hour 400円 and
 *     3 hours 1,200円 are two buttons; owner, 2026-12-25). The form saves that button as each line's `pick`; a
 *     line without a `pick` has the button of its own visit too.
 *   - stays of the part-of-the-fee answer (`part`, owner 2026-12-25) keep their amount while it is no more than
 *     the fee of the stay; an amount equal to that fee is the form's own proposal again.
 *   - any other list (a line with another button than its own visit's, such as the one button for the longest
 *     stay that the form saved on 2026-12-24 and 25, an amount the shop picked itself, or visits by time next to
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
  if (stays.length === list.length && stays.every((ty) => ty.part === true && ty.all !== true && button(ty) <= own(ty)))
    return stays.map((ty) => ({ ...ty, pick: button(ty) < own(ty) ? button(ty) : null }));
  if (stays.length === list.length && stays.every((ty) => button(ty) === own(ty))) {
    const whole = stays.find((ty) => ty.all === true);
    if (!whole) return stays.map((ty) => ({ ...ty, pick: null }));
    // Any length while open is one line: its visitors are all the visitors
    if (stays.every((ty) => own(ty) === top)) return [{ ...whole, h: '1', pick: null, n: stays.length > 1 ? String(stays.reduce((a, ty) => a + (Number(ty.n) || 0), 0)) : whole.n }];
  }
  return list.map((ty) => (ty.basis === 'fixed' ? ty : { ...ty, h: '1', all: false, basis: 'fixed', pick: button(ty), buy: cleanBuy(ty.buy) }));
}

/**
 * The calculation of step 2. A hotel keeps its own rule (owner, 2026-12-24): each stay gets the smallest of
 * 1泊〜4週間 that covers it, else 全額無料, and the hotel may pick another.
 * A shop (owner, 2026-12-24):
 *   - the whole fee: each stay entered gets its own button, the fee of that stay from opening (everyone 1 hour =
 *     one 400円 button; 1 hour and 3 hours = a 400円 and a 1,200円 button: a shop that names two kinds of customers
 *     needs two buttons, owner 2026-12-25), never more than the fee from opening to closing; stays with the same
 *     fee share a button; any length while open = the fee from opening to closing. A customer is billed the real
 *     fee of the stay, at most the button.
 *   - part of the fee: the amount chosen, one button for each different amount. A stay of this answer (`part`)
 *     gets the fee of that stay unless the shop chose less (owner, 2026-12-25).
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
  const rows = types.map((ty) => {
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
    // A hotel picks among its stays; a shop that pays part of the fee may lower the amount of a stay
    const lowered = !hotel && ty.part === true && picked && ty.pick <= suggested;
    const value = (hotel && picked) || lowered ? ty.pick : suggested;
    // A hotel above the suggestion (owner, 2026-12-06: warn, do not block): the most it can pay per guest is the
    // value itself; otherwise at most the value and never more than the fee of the stay
    const over = hotel && value !== FULL && suggested !== FULL && value > suggested;
    const per = value === FULL ? cost : over ? value : Math.min(value, cost);
    const set = (cost > 0 || (ready && free)) && bought(ty);
    const done = set && okCount(n);
    return { ...ty, minutes, count: n, cost, cover, free, suggested, value, per, over, set, done, total: done ? n * per : 0 };
  });
  return { rows, steps, stays, total, ready, max, start, windowMin };
}
