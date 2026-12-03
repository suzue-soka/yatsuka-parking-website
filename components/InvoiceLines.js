'use client';

import { useState } from 'react';
import { totals } from '@/lib/driver-invoice';
import { BANKS } from '@/lib/bank-accounts';

const yen = (n) => (n ?? 0).toLocaleString('ja-JP');
const toInt = (v) => {
  const s = String(v ?? '').replace(/[,，円\s]/g, '');
  const n = Number(s);
  return s !== '' && Number.isInteger(n) ? n : 0;
};

// Invoice block of the admin invoice forms, laid out like 鈴江's paper invoice (owner, 2026-12-03):
// ご請求金額 and お支払い期限 at the top, 振込先口座, then 項目 / 単価 / 数量 / 金額 and 小計・消費税・合計.
//   mode 'parts'   accident: fixed parts list, quantity per part, prices before tax (+10%)
//   mode 'parking' unpaid exit: one 駐車料金 line, amount typed, tax included
//   mode 'free'    general invoice (GN): typed lines, tax included or before tax as chosen
// Field names: part_<key>, amount, desc_N / unit_N / qty_N, tax, bank (read by the server actions).
export default function InvoiceLines({ mode, A, due, parts = [], amount = '', sub = [] }) {
  const [qty, setQty] = useState(() => Object.fromEntries(parts.map((p) => [p.key, '0'])));
  const [fee, setFee] = useState(amount === null || amount === undefined ? '' : String(amount));
  const [rows, setRows] = useState([{ id: 0, desc: '', unit: '', qty: '1' }]);
  const [taxMode, setTaxMode] = useState('exclusive');

  const lines =
    mode === 'parts'
      ? parts.map((p) => ({ quantity: toInt(qty[p.key]), unit_yen: p.unit_yen }))
      : mode === 'parking'
        ? [{ quantity: 1, unit_yen: toInt(fee) }]
        : rows.map((r) => ({ quantity: toInt(r.qty), unit_yen: toInt(r.unit) }));
  const tm = mode === 'parts' ? 'exclusive' : mode === 'parking' ? 'inclusive' : taxMode;
  const t = totals(lines, tm);
  const tag = tm === 'exclusive' ? A.exTag : A.inTag;
  const amt = (q, u) => (q > 0 ? `${yen(q * u)}円` : '—');
  const setRow = (id, k, v) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [k]: v } : r)));

  return (
    <div className="inv">
      <table className="inv-head">
        <tbody>
          <tr>
            <th scope="row">{A.billed}</th>
            <td className="inv-big">{yen(t.total)}円</td>
          </tr>
          <tr>
            <th scope="row">{A.due}</th>
            <td>{due}</td>
          </tr>
        </tbody>
      </table>
      <p className="small muted inv-rule">{A.dueRule}</p>

      <label htmlFor="bank">{A.bank}</label>
      <select id="bank" name="bank" defaultValue={BANKS[0].key}>
        {BANKS.map((b) => (
          <option key={b.key} value={b.key}>{b.label}</option>
        ))}
      </select>

      {mode === 'free' && (
        <fieldset className="inv-tax">
          <legend>{A.taxMode}</legend>
          {['exclusive', 'inclusive'].map((m) => (
            <label key={m}>
              <input type="radio" name="tax" value={m} checked={taxMode === m} onChange={() => setTaxMode(m)} /> {A.taxModes[m]}
            </label>
          ))}
        </fieldset>
      )}

      <table className={`inv-lines${mode === 'free' ? ' inv-free' : ''}`}>
        <thead>
          <tr>
            <th scope="col">{A.lineTh[0]}</th>
            <th scope="col">{A.lineTh[1]}{tag}</th>
            <th scope="col">{A.lineTh[2]}</th>
            <th scope="col">{A.lineTh[3]}</th>
          </tr>
        </thead>
        <tbody>
          {mode === 'parts' &&
            parts.map((p) => (
              <tr key={p.key}>
                <td>{p.description}</td>
                <td>{yen(p.unit_yen)}円</td>
                <td>
                  <input
                    className="inv-qty"
                    name={`part_${p.key}`}
                    type="number"
                    min="0"
                    max="20"
                    step="1"
                    value={qty[p.key]}
                    onChange={(e) => setQty((q) => ({ ...q, [p.key]: e.target.value }))}
                    aria-label={`${p.description} ${A.lineTh[2]}`}
                  />
                </td>
                <td>{amt(toInt(qty[p.key]), p.unit_yen)}</td>
              </tr>
            ))}
          {mode === 'parking' && (
            <tr>
              <td>
                駐車料金
                {sub.map((s) => (
                  <span key={s} className="inv-sub">{s}</span>
                ))}
              </td>
              <td>
                <input
                  className="inv-price"
                  name="amount"
                  inputMode="numeric"
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  required
                  aria-label={`駐車料金 ${A.lineTh[1]}${tag}`}
                />
              </td>
              <td>1</td>
              <td>{amt(1, toInt(fee))}</td>
            </tr>
          )}
          {mode === 'free' &&
            rows.map((r, i) => (
              <tr key={r.id}>
                <td>
                  <input
                    className="inv-desc"
                    name={`desc_${r.id}`}
                    value={r.desc}
                    placeholder={A.descPh}
                    onChange={(e) => setRow(r.id, 'desc', e.target.value)}
                    aria-label={`${A.lineTh[0]} ${i + 1}`}
                  />
                </td>
                <td>
                  <input
                    className="inv-price"
                    name={`unit_${r.id}`}
                    inputMode="numeric"
                    value={r.unit}
                    onChange={(e) => setRow(r.id, 'unit', e.target.value)}
                    aria-label={`${A.lineTh[1]} ${i + 1}`}
                  />
                </td>
                <td>
                  <input
                    className="inv-qty"
                    name={`qty_${r.id}`}
                    type="number"
                    min="1"
                    step="1"
                    value={r.qty}
                    onChange={(e) => setRow(r.id, 'qty', e.target.value)}
                    aria-label={`${A.lineTh[2]} ${i + 1}`}
                  />
                </td>
                <td>{amt(toInt(r.qty), toInt(r.unit))}</td>
              </tr>
            ))}
        </tbody>
      </table>
      {mode === 'free' && (
        <button
          type="button"
          className="btn btn-line inv-add"
          onClick={() => setRows((rs) => [...rs, { id: Math.max(...rs.map((r) => r.id)) + 1, desc: '', unit: '', qty: '1' }])}
        >
          {A.addLine}
        </button>
      )}

      <table className="inv-sums">
        <tbody>
          {tm === 'exclusive' ? (
            <>
              <tr>
                <th scope="row">{A.subtotal}</th>
                <td>{yen(t.subtotal)}円</td>
              </tr>
              <tr>
                <th scope="row">{A.taxLine}</th>
                <td>{yen(t.tax)}円</td>
              </tr>
              <tr className="inv-total">
                <th scope="row">{A.total}</th>
                <td>{yen(t.total)}円</td>
              </tr>
            </>
          ) : (
            <>
              <tr className="inv-total">
                <th scope="row">{A.total}</th>
                <td>{yen(t.total)}円</td>
              </tr>
              <tr>
                <th scope="row">{A.ofTax}</th>
                <td>{yen(t.tax)}円</td>
              </tr>
            </>
          )}
        </tbody>
      </table>
    </div>
  );
}
