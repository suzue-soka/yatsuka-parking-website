// Settings-change requests (owner, 2026-12-06). A change is requested at least one month before it starts,
// as the portal guide says (適用開始の1か月前まで).
import { jstToday } from './dates.js';

/** Earliest start date of a change requested today (JST): the same day of the next month, "YYYY-MM-DD". */
export function changeStartMin(today = jstToday()) {
  const [y, m, d] = today.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // last day of next month
  const next = new Date(Date.UTC(y, m, Math.min(d, last)));
  return next.toISOString().slice(0, 10);
}

/** True for "YYYY-MM-DD" on or after the earliest start date. */
export const validChangeStart = (v, today = jstToday()) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v)) && v >= changeStartMin(today);
