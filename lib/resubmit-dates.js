// Dates of the re-submission reminder (owner, 2026-12-09), kept apart so tests can load them.
import { addWorkingDays } from './holidays.js';

export const REMIND_WORKING_DAYS = 5;

/** The link's last day as the shop reads it (same format as the first email). */
export function untilText(lang, until) {
  const [y, m, d] = until.split('-').map(Number);
  return lang === 'en'
    ? new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    : `${y}年${m}月${d}日`;
}

/** True when the reminder is due today: the link still works and ends within 5 working days. */
export function reminderDue(today, until) {
  return !!until && until >= today && until <= addWorkingDays(today, REMIND_WORKING_DAYS);
}
