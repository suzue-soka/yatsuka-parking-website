// Admin revenue page (owner, 2026-12-06): income per month from what the database holds.
// Amounts include tax. Each source is booked in the month it is for:
// - pd:    Park Direct 送金明細 of that month's payments (parkdirect_remittances.total_yen)
// - qr:    partner monthly invoices (invoices.kind = 'monthly', published or paid) by period_month
// - flat:  flat-fee partners' confirmed transfers (flat_fee_receipts) by period_month
// - other: fixed monthly income (fixed_incomes), e.g. the car share rent
// - hourly: pay machine sales; no source yet (ParkingWeb sales reports of the new system, from 2027-02-02)
export const SOURCES = ['hourly', 'pd', 'qr', 'flat', 'other'];

const ym = (d) => String(d).slice(0, 7);
export function addMonths(month, n) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}
/** First month ('YYYY-MM') of the fiscal year (April to March) that holds `month`. */
export function fiscalStart(month) {
  const [y, m] = month.split('-').map(Number);
  return `${m >= 4 ? y : y - 1}-04`;
}

/**
 * rows: { remittances:[{month,total_yen}], invoices:[{period_month,total_yen}], receipts:[{period_month,amount_yen}],
 *         fixed:[{monthly_yen,from_month,to_month}], hourly:[{month,yen}] }
 * todayIso: Japan date. The headline month is the last complete month.
 * Returns { month, months:[12 × { ym, hourly, pd, qr, flat, other, total, lastYear }], prev, lastYear, fiscalTotal, fiscalFrom }.
 */
export function buildRevenue(rows, todayIso) {
  const month = addMonths(ym(todayIso), -1);
  const first = addMonths(month, -23);
  const by = new Map();
  const cell = (m) => {
    if (m < first || m > month) return null;
    if (!by.has(m)) by.set(m, { ym: m, hourly: 0, pd: 0, qr: 0, flat: 0, other: 0 });
    return by.get(m);
  };
  for (let i = 0; i < 24; i += 1) cell(addMonths(first, i));
  const add = (m, key, yen) => { const c = cell(m); if (c) c[key] += yen || 0; };
  for (const r of rows.remittances || []) add(r.month, 'pd', r.total_yen);
  for (const r of rows.invoices || []) add(ym(r.period_month), 'qr', r.total_yen);
  for (const r of rows.receipts || []) add(ym(r.period_month), 'flat', r.amount_yen);
  for (const r of rows.hourly || []) add(r.month, 'hourly', r.yen);
  for (const f of rows.fixed || []) {
    for (const c of by.values()) {
      if (c.ym >= ym(f.from_month) && (!f.to_month || c.ym <= ym(f.to_month))) c.other += f.monthly_yen;
    }
  }
  const all = [...by.values()].sort((a, b) => (a.ym < b.ym ? -1 : 1));
  for (const c of all) c.total = SOURCES.reduce((s, k) => s + c[k], 0);
  const total = (m) => by.get(m)?.total ?? 0;
  const months = all.slice(12).map((c) => ({ ...c, lastYear: total(addMonths(c.ym, -12)) }));
  const fiscalFrom = fiscalStart(month);
  return {
    month,
    months,
    prev: total(addMonths(month, -1)),
    lastYear: total(addMonths(month, -12)),
    fiscalFrom,
    fiscalTotal: all.filter((c) => c.ym >= fiscalFrom).reduce((s, c) => s + c.total, 0),
  };
}

/** Change against a base as text: '+3.4%', '−0.9%', or '—' when the base is 0. */
export function pct(a, b) {
  return b ? `${a >= b ? '+' : '−'}${Math.abs(((a - b) / b) * 100).toFixed(1)}%` : '—';
}

/** Kind of a 送金明細 summary item, from its label in Park Direct's file. */
export function remittanceItemKind(label) {
  const m = String(label).match(/^(\d{4})年(\d{1,2})月分賃料合計$/);
  if (m) return { kind: 'next', month: `${m[1]}-${m[2].padStart(2, '0')}` };
  if (/以外の賃料合計$/.test(label)) return { kind: 'other' };
  if (label === '保管場所使用承諾証明書発行料合計') return { kind: 'cert' };
  if (label === '保管場所使用承諾証明書代行発行料') return { kind: 'offset' };
  return { kind: 'raw' };
}

export async function loadRevenue(supabase, todayIso) {
  const from = `${addMonths(ym(todayIso), -24)}-01`;
  const [rem, inv, rec, fix] = await Promise.all([
    supabase.from('parkdirect_remittances').select('month, total_yen, issued_on, transfer_on, items, contract_rows').order('month', { ascending: false }),
    supabase.from('invoices').select('period_month, total_yen').eq('kind', 'monthly').in('status', ['published', 'paid']).gte('period_month', from),
    supabase.from('flat_fee_receipts').select('period_month, amount_yen').gte('period_month', from),
    supabase.from('fixed_incomes').select('monthly_yen, from_month, to_month'),
  ]);
  const remittances = rem.data || [];
  const latest = remittances[0] || null;
  return {
    ...buildRevenue({ remittances, invoices: inv.data || [], receipts: rec.data || [], fixed: fix.data || [], hourly: [] }, todayIso),
    latestRemittance: latest && { month: latest.month, transferOn: latest.transfer_on, total: latest.total_yen, items: latest.items || [], rows: (latest.contract_rows || []).length },
  };
}
