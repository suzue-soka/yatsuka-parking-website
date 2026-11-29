'use client';

import { useState } from 'react';
import { stayFee, parseTime, windowFee, minutesForValue } from '@/lib/partner-rate';
import { applyValuesText } from '@/lib/content/apply-values';

const STEP = 100;
const EXAMPLES = [30, 60, 120, 180];
const nowrap = { whiteSpace: 'nowrap' };

/**
 * Opening hours, the fee from opening to closing, and 1–2 validation values per machine chosen with sliders.
 * Field names: open_time, close_time, count, v_<machine>_0, v_<machine>_1 (yen; second optional).
 * `yen(n)` formats an amount. The order summary reads the other fields of the same form when it is opened.
 */
export default function ValueFields({ lang = 'ja', yen }) {
  const t = applyValuesText(lang);
  const [open, setOpen] = useState('');
  const [close, setClose] = useState('');
  const [count, setCount] = useState(1);
  const [values, setValues] = useState(() => Array.from({ length: 5 }, () => [null, null]));
  const [second, setSecond] = useState(() => Array.from({ length: 5 }, () => false));
  const [order, setOrder] = useState(null);

  const total = windowFee(open, close);
  const ready = total > 0;
  const clamp = (v) => Math.min(Math.max(v ?? total, STEP), total);
  const value = (i, j) => clamp(values[i][j]);
  const setValue = (i, j, v) => {
    setValues(values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    setOrder(null);
  };
  const label = (v) => `${yen(v)}（${t.upTo(t.dur(minutesForValue(v)))}）`;
  const openMin = parseTime(open);

  const slider = (i, j, text) => (
    <div className="form">
      <label htmlFor={`v_${i}_${j}`}>
        {text}：<strong style={nowrap}>{label(value(i, j))}</strong>
      </label>
      <input
        id={`v_${i}_${j}`}
        name={`v_${i}_${j}`}
        type="range"
        min={STEP}
        max={total}
        step={STEP}
        value={value(i, j)}
        onChange={(e) => setValue(i, j, Number(e.target.value))}
        style={{ width: '100%' }}
      />
    </div>
  );

  const showOrder = (e) => {
    const fd = new FormData(e.currentTarget.form);
    const get = (k) => String(fd.get(k) || '').trim();
    setOrder({ shop: get('company'), address: get('address'), contact: get('contact'), phone: get('phone'), email: get('email') });
  };

  return (
    <>
      <h3 className="apply-sub">{t.title}</h3>
      <p className="small muted" style={{ margin: 0 }}>
        {t.lead}
      </p>
      <div className="order-machine-row">
        <div className="form">
          <label htmlFor="open_time">{t.open}</label>
          <input id="open_time" name="open_time" type="time" required value={open} onChange={(e) => { setOpen(e.target.value); setOrder(null); }} />
        </div>
        <div className="form">
          <label htmlFor="close_time">{t.close}</label>
          <input id="close_time" name="close_time" type="time" required value={close} onChange={(e) => { setClose(e.target.value); setOrder(null); }} />
        </div>
      </div>
      {!ready && <p className="small muted">{t.needHours}</p>}
      {ready && (
        <>
          <p role="status" aria-live="polite" style={{ margin: '4px 0' }}>
            {t.total}：<strong style={{ ...nowrap, fontSize: '1.25em' }}>{yen(total)}</strong>
          </p>
          <p className="small muted" style={{ margin: '0 0 8px' }}>
            {t.rate}
          </p>
          <p className="small">{t.rule}</p>
          <label htmlFor="count">{t.count}</label>
          <select id="count" name="count" value={count} onChange={(e) => { setCount(Number(e.target.value)); setOrder(null); }}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          {Array.from({ length: count }, (_, i) => (
            <fieldset key={i} className="order-machine">
              <legend>{t.machine.replace('{n}', i + 1)}</legend>
              {slider(i, 0, t.value1)}
              <label className="check">
                <input
                  type="checkbox"
                  checked={second[i]}
                  onChange={(e) => { setSecond(second.map((s, k) => (k === i ? e.target.checked : s))); setOrder(null); }}
                />
                <span>{t.useSecond}</span>
              </label>
              {second[i] && slider(i, 1, t.value2)}
            </fieldset>
          ))}
          <div className="estimate" role="status" aria-live="polite">
            <p className="small" style={{ margin: '2px 0 8px' }}>
              <strong>{t.exTitle}</strong>
            </p>
            <div style={{ overflowX: 'auto' }}>
              <table className="small" style={{ borderCollapse: 'collapse', width: '100%' }}>
                <thead>
                  <tr>
                    {[t.exStay, t.exFee, t.exShop, t.exCust].map((h) => (
                      <th key={h} style={{ textAlign: 'right', padding: '4px 8px', ...nowrap }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {EXAMPLES.map((m) => {
                    const fee = stayFee(openMin, m);
                    const shop = Math.min(fee, value(0, 0));
                    return (
                      <tr key={m}>
                        {[t.dur(m), yen(fee), yen(shop), yen(fee - shop)].map((c, k) => (
                          <td key={k} className="num" style={{ textAlign: 'right', padding: '4px 8px', ...nowrap }}>
                            {c}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="small muted" style={{ margin: '8px 0 0' }}>
              {t.fixed}
            </p>
          </div>
          <button className="btn" type="button" onClick={showOrder}>
            {t.order}
          </button>
          {order && (
            <div className="card" role="status" style={{ marginTop: 12 }}>
              <h3 style={{ marginTop: 0 }}>{t.orderTitle}</h3>
              <dl className="small" style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '4px 16px', margin: 0 }}>
                {[
                  [t.parking, '谷塚駅東口共同駐車場'],
                  [t.shop, order.shop],
                  [t.address, order.address],
                  [t.contact, order.contact],
                  [t.phone, order.phone],
                  [t.email, order.email],
                  [t.hours, `${open} – ${close}`],
                  [t.count, String(count)],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: 'contents' }}>
                    <dt className="muted">{k}</dt>
                    <dd style={{ margin: 0 }}>{v || '—'}</dd>
                  </div>
                ))}
                {Array.from({ length: count }, (_, i) => (
                  <div key={`m${i}`} style={{ display: 'contents' }}>
                    <dt className="muted">{t.machine.replace('{n}', i + 1)}</dt>
                    <dd style={{ margin: 0 }}>
                      <span style={{ ...nowrap, display: 'block' }}>
                        {t.button(1)}：{yen(value(i, 0))}
                      </span>
                      {second[i] && (
                        <span style={{ ...nowrap, display: 'block' }}>
                          {t.button(2)}：{yen(value(i, 1))}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="small muted" style={{ marginBottom: 0 }}>
                {t.orderNote}
              </p>
            </div>
          )}
        </>
      )}
    </>
  );
}
