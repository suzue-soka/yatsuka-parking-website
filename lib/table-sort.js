// Shared by the sortable tables (owner, 2026-12-23): how a cell's text is compared.
// Numbers are compared as numbers (¥, 円, %, commas ignored); empty values ("—") always go last;
// text (dates included, written YYYY-MM-DD or YYYY/MM/DD) is compared in Japanese order with numbers inside.
export function sortValue(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s === '—') return null;
  const n = s.replace(/[¥￥,円%\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(n) ? Number(n) : s;
}

/** Compare two values from sortValue; dir 1 = ascending, -1 = descending. Empty values stay last either way. */
export function compareSort(x, y, dir = 1) {
  if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
  const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ja', { numeric: true });
  return c * dir;
}
