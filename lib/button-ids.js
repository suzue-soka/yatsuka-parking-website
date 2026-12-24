// Btn. IDs (owner, 2026-12-06): each button of a QR割引発券機 has its own ID, 01 to 99. Amano calls it
// 店No. (documents, emails, ParkingWeb CSV); the admin dashboard shows it as "Btn. ID" in every language.
// The rows come from store_numbers: { store_no, machine_no, button, value } where value is an amount in
// yen as text, 't1'..'t3' (1〜3時間, time tickets, owner 2026-12-24), 'full' (全額無料) or null (button not used).

export const two = (n) => String(n).padStart(2, '0');

/** Value of one button as text; `unused` when the button has no value. */
export const buttonValue = (row, yen, full, unused = null, hours = (h) => `${h}時間`) =>
  row?.value === 'full' ? full : /^t[1-3]$/.test(row?.value || '') ? hours(Number(row.value.slice(1))) : row?.value ? yen(Number(row.value)) : unused;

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

/** Line for Amano: "店No.01：3時間、店No.02：1,400円" (an unused button: 未使用). */
export const amanoMachineLine = (m) =>
  m.buttons.map((b) => `店No.${two(b.store_no)}：${buttonValue(b, (v) => `${v.toLocaleString('ja-JP')}円`, '全額無料', '未使用')}`).join('、');
