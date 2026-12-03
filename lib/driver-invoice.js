// Driver invoices (DR…) for cars that left without paying and for accidents — owner, 2026-12-02.
// Prices before tax; 10% is added in the total (tax_mode 'exclusive').

// Parts that break in an accident at the gate (owner, 2026-12-02: the admin ticks what broke).
export const PARTS = [
  { key: 'baseBar', description: '緩衝材付グラス曲げ元バー 4m仕様（VG438800）', unit_yen: 20900, unit: '本' },
  { key: 'tipBar', description: '緩衝材付グラス曲げ先バー 4m仕様（VG438900）', unit_yen: 23100, unit: '本' },
  { key: 'alarm', description: 'バー折れ警報一式（曲げバー用）（VG476050）', unit_yen: 38000, unit: '式' },
  { key: 'mountBar', description: '検出部取付バー（直バー用）', unit_yen: 3600, unit: '本' },
  { key: 'install', description: '取付工事費用', unit_yen: 6000, unit: '式' },
];

/** Form fields part_<key> = quantity → invoice lines (quantity 0 or empty = not broken). */
export function partLines(get) {
  const out = [];
  for (const p of PARTS) {
    const q = Number(String(get(`part_${p.key}`) ?? '').trim() || 0);
    if (Number.isInteger(q) && q > 0) out.push({ description: p.description, quantity: q, unit_yen: p.unit_yen });
  }
  return out;
}

/** Unpaid exit: one 駐車料金 line with the entry and exit times under it. */
export function parkingLine(amount, enteredAt, exitedAt) {
  const sub = [];
  if (enteredAt) sub.push(`入庫 ${enteredAt}`);
  if (exitedAt) sub.push(`出庫 ${exitedAt}`);
  return { description: '駐車料金', quantity: 1, unit_yen: amount, sub };
}

/** General invoice (GN, owner 2026-12-03): free lines desc_N / unit_N / qty_N; empty rows are skipped. */
export function freeLines(fd) {
  const out = [];
  const idx = new Set();
  for (const [k] of fd.entries()) {
    const m = /^desc_(\d+)$/.exec(k);
    if (m) idx.add(Number(m[1]));
  }
  for (const i of [...idx].sort((a, b) => a - b)) {
    const description = String(fd.get(`desc_${i}`) ?? '').trim();
    const unit = toInt(fd.get(`unit_${i}`));
    const q = toInt(fd.get(`qty_${i}`));
    if (!description && unit == null && q == null) continue;
    out.push({ description, quantity: q ?? 0, unit_yen: unit ?? -1 });
  }
  return out;
}

/** '12,000円' → 12000; empty → null. */
export function toInt(v) {
  const s = String(v ?? '').replace(/[,，円\s]/g, '');
  if (s === '') return null;
  const n = Number(s);
  return Number.isInteger(n) ? n : NaN;
}

/** Same arithmetic as the database function issue_driver_invoice (for the preview). */
export function totals(lines, taxMode) {
  const sum = lines.reduce((s, l) => s + l.quantity * l.unit_yen, 0);
  if (taxMode === 'exclusive') {
    const tax = Math.floor(sum * 0.1);
    return { subtotal: sum, tax, total: sum + tax };
  }
  const tax = Math.floor((sum * 10) / 110);
  return { subtotal: sum - tax, tax, total: sum };
}
