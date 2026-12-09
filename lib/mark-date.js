import { createElement, Fragment } from 'react';

// The start date of the new system (2 Feb 2027) is shown in orange wherever the site writes it
// (owner, 2026-12-10). Class .start-date in app/globals.css (orange text, bold, no line break).
// Matches 2027年2月2日, 2 Feb 2027, 2 February 2027, and 2月2日 / 2 February alone (not 12月2日).
export const START_DATE_RE = /(2027年2月2日|(?<![\d０-９])2月2日|(?<!\d)2 Feb(?:ruary)?(?: 2027)?)/;

// Text -> text with the date wrapped; returns the string itself when there is no date.
export function markDate(text) {
  if (typeof text !== 'string' || !START_DATE_RE.test(text)) return text;
  return text.split(START_DATE_RE).map((part, i) =>
    i % 2 ? createElement('span', { key: `d${i}`, className: 'start-date' }, part) : createElement(Fragment, { key: `t${i}` }, part),
  );
}
