// Park Direct 送金明細 (monthly transfer detail) file, as downloaded from 送金明細ファイル一覧 on
// mgt.park-direct.jp (file of 2026年11月決済分 read on 2026-12-06, owner). Three sheets:
// - サマリレポート: 発行日, 送金予定日, 「YYYY年M月決済分送金明細」, items with 金額小計（税込）, 合計送金額 (税込)
// - 拠点別集計: the same items per site (not read)
// - 契約単位明細: one row per contract and item, columns as in COL below
// Amounts include tax. The rent in the file of month M is mostly the rent of month M+1 (paid in advance).
export const COL = {
  no: 'No.', site: '拠点名', space: '区画番号', contract: '契約番号', name: '契約者氏名', kind: '契約区分',
  start: '原契約開始日', end: '解約日', type: '送金タイプ', item: '送金費目', tax: '課税／非課税',
  billed: '① 請求金額（税込）', adjust: '② 送金調整額（税込）', sent: '③ 送金金額（税込）（① + ②）', note: '備考',
};
const SUMMARY = 'サマリレポート';
const DETAIL = '契約単位明細';

const jpDate = (s) => {
  const m = String(s ?? '').match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
};
const slashDate = (s) => {
  const m = String(s ?? '').match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : null;
};
const dash = (v) => (v == null || v === 'ー' || v === '-' ? null : v);
const cells = (row) => (row || []).filter((v) => v != null);

/** sheets: output of readXlsx. Returns { error } or the parsed file. */
export function parseRemittance(sheets) {
  const sum = sheets.find((s) => s.name === SUMMARY);
  const det = sheets.find((s) => s.name === DETAIL);
  if (!sum || !det) return { error: 'sheets', message: `sheets ${SUMMARY} / ${DETAIL} not found` };

  const out = { month: null, issuedOn: null, transferOn: null, addressee: null, items: [], total: null, rows: [] };
  let group = null;
  let inItems = false;
  for (const row of sum.rows) {
    const c = cells(row);
    if (!c.length) continue;
    const [a, b] = c;
    const m = typeof a === 'string' && a.match(/^(\d{4})年(\d{1,2})月決済分送金明細$/);
    if (m) out.month = `${m[1]}-${m[2].padStart(2, '0')}`;
    else if (a === '発行日') out.issuedOn = jpDate(b);
    else if (a === '送金予定日') out.transferOn = jpDate(b);
    else if (typeof a === 'string' && /御中\s*$/.test(a)) out.addressee = a.replace(/[\s　]*御中\s*$/, '');
    else if (a === '詳細') inItems = true;
    else if (a === '合計') inItems = false;
    else if (a === '合計送金額 (税込)' && typeof b === 'number') out.total = b;
    else if (inItems && c.length === 1 && typeof a === 'string') group = a;
    else if (inItems && typeof a === 'string' && typeof b === 'number') out.items.push({ group, label: a, yen: b });
  }
  if (!out.month) return { error: 'month', message: 'title 「YYYY年M月決済分送金明細」 not found' };
  if (out.total == null) return { error: 'total', message: '合計送金額 (税込) not found' };

  const head = det.rows[0] || [];
  const at = Object.fromEntries(Object.entries(COL).map(([k, label]) => [k, head.indexOf(label)]));
  const missing = Object.entries(at).filter(([k, i]) => i < 0 && k !== 'note').map(([k]) => COL[k]);
  if (missing.length) return { error: 'columns', message: `columns not found: ${missing.join(', ')}` };
  for (const row of det.rows.slice(1)) {
    if (!row || typeof row[at.sent] !== 'number') continue;
    const g = (k) => (at[k] >= 0 ? dash(row[at[k]]) : null);
    out.rows.push({
      space: g('space') == null ? null : String(g('space')),
      contract: g('contract'),
      name: g('name'),
      start: slashDate(g('start')),
      end: slashDate(g('end')),
      type: g('type'),
      item: g('item'),
      taxed: g('tax') === '課税',
      billed: row[at.billed] ?? 0,
      adjust: row[at.adjust] ?? 0,
      yen: row[at.sent],
      note: g('note'),
    });
  }
  const itemSum = out.items.reduce((s, i) => s + i.yen, 0);
  const rowSum = out.rows.reduce((s, r) => s + r.yen, 0);
  if (itemSum !== out.total) return { error: 'itemSum', message: `items add up to ${itemSum}, total says ${out.total}` };
  if (rowSum !== out.total) return { error: 'rowSum', message: `contract rows add up to ${rowSum}, total says ${out.total}` };
  return out;
}

/** Months 'YYYY-MM' whose file Park Direct should have issued (last day of the month, Japan time)
 *  and that are not stored yet. first = the first month Park Direct has a file for. */
export function wantedMonths(have, todayIso, first = '2026-06') {
  const got = new Set(have);
  const out = [];
  let [y, m] = first.split('-').map(Number);
  for (;;) {
    const ym = `${y}-${String(m).padStart(2, '0')}`;
    const last = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
    if (last > todayIso) break;
    if (!got.has(ym)) out.push(ym);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}
