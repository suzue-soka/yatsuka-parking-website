// Btn. IDs (owner, 2026-12-06): each button of a QR割引発券機 has its own ID, 01 to 99. Amano calls it
// 店No. (documents, emails, ParkingWeb CSV); the admin dashboard shows it as "Btn. ID" in every language.
// The rows come from store_numbers: { store_no, machine_no, button, value } where value is an amount in
// yen as text, 'full' (全額無料) or null (button not used).

export const two = (n) => String(n).padStart(2, '0');

import { isTime, timeLabel } from './value-items.js';

/** Value of one button as text: 全額無料, 「3時間」 (owner, 2026-12-24) or yen; `unused` when the button has no value. */
export const buttonValue = (row, yen, full, unused = null, lang = 'ja') =>
  row?.value === 'full' ? full : isTime(row?.value) ? timeLabel(row.value, lang) : row?.value ? yen(Number(row.value)) : unused;

/** Current rows grouped per machine, in machine order: [{ no, buttons: [row, row] }]. */
export function machinesOf(rows) {
  const by = new Map();
  for (const r of rows || []) {
    if (r.machine_no == null || r.valid_to) continue;
    if (!by.has(r.machine_no)) by.set(r.machine_no, []);
    by.get(r.machine_no).push(r);
  }
  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([no, buttons]) => ({ no, buttons: buttons.sort((a, b) => a.button - b.button) }));
}

/** Line for Amano: "店No.01：3時間、店No.02：1,800円" (an unused button: 未使用). */
export const amanoMachineLine = (m) =>
  m.buttons.map((b) => `店No.${two(b.store_no)}：${buttonValue(b, (v) => `${v.toLocaleString('ja-JP')}円`, '全額無料', '未使用')}`).join('、');
