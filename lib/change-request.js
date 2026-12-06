// Settings-change requests (owner, 2026-12-06). The wished start date is information only: no minimum
// notice. The change applies once Amano has reprogrammed the machine.
import { jstToday } from './dates.js';

/** Earliest wished start date of a change requested today (JST): today, "YYYY-MM-DD". */
export const changeStartMin = (today = jstToday()) => today;

/** True for a real "YYYY-MM-DD" date that is not in the past. */
export const validChangeStart = (v, today = jstToday()) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !Number.isNaN(Date.parse(v)) && v >= changeStartMin(today);
