'use client';

import { useState } from 'react';
import { stayFee, parseTime, windowFee, minutesForValue, valueForMinutes, monthlyEstimate } from '@/lib/partner-rate';
import { applyValuesText } from '@/lib/content/apply-values';

const STEP = 100;
const EXAMPLES = [30, 60, 120, 180];
const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0'));
const nowrap = { whiteSpace: 'nowrap' };

/**
 * Partner application, "ご利用内容" step (owner, 2026-11-30):
 *  1. opening and closing time in 24-hour form (hour and minute lists, no AM/PM),
 *  2. customers per month,
 *  3. parking time or fee the shop covers per customer (the validation value),
 *  4. monthly cost estimate = customers × value (rule B: the most the month can cost),
 *  5. machines: button 1 of machine 1 is the value of step 3; other buttons by slider.
 * Field names: open_time, close_time ("HH:MM"), monthly_customers, count, v_<machine>_0, v_<machine>_1 (yen).
 * `yen(n)` formats an amount. The order summary reads the other fields of the same form when it is opened.
 */
export default function ValueFields({ lang = 'ja', yen }) {
  const t = applyValuesText(lang);
  const [time, setTime] = useState({ oh: '', om: '00', ch: '', cm: '00' });
  const [customers, setCustomers] = useState('');
  const [mode, setMode] = useState('time');
  const [main, setMain] = useState(null);
  const [count, setCount] = useState(1);
  const [values, setValues] = useState(() => Array.from({ length: 5 }, () => [null, null]));
  const [second, setSecond] = useState(() => Array.from({ length: 5 }, () => false));
  const [order, setOrder] = useState(null);

  const open = time.oh ? `${time.oh}:${time.om}` : '';
  const close = time.ch ? `${time.ch}:${time.cm}` : '';
  const total = windowFee(open, close);
  const ready = total >= STEP;
  const clamp = (v, fallback) => Math.min(Math.max(v ?? fallback, STEP), total);
  const mainValue = ready ? clamp(main, total) : 0;
  const value = (i, j) => (i === 0 && j === 0 ? mainValue : clamp(values[i][j], mainValue));
  const setValue = (i, j, v) => {
    setValues(values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    setOrder(null);
  };
  const changeTime = (k, v) => {
    setTime({ ...time, [k]: v });
    setOrder(null);
  };
  const label = (v) => `${yen(v)}（${t.upTo(t.dur(minutesForValue(v)))}）`;
  const openMin = parseTime(open);
  const estimate = monthlyEstimate(Number(customers), mainValue);
  // Daytime durations in 15-minute steps whose value fits the fee from opening to closing.
  const durations = [];
  for (let m = 15; ready && valueForMinutes(m) <= total; m += 15) durations.push(m);

  const timeSelect = (prefix, legend) => (
    <fieldset className="form" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend style={{ padding: 0 }}>{legend}</legend>
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
        <select aria-label={`${legend} ${t.hour}`} value={time[`${prefix}h`]} onChange={(e) => changeTime(`${prefix}h`, e.target.value)} required style={{ width: 'auto' }}>
          <option value="">--</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span>:</span>
        <select aria-label={`${legend} ${t.minute}`} value={time[`${prefix}m`]} onChange={(e) => changeTime(`${prefix}m`, e.target.value)} style={{ width: 'auto' }}>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </span>
    </fieldset>
  );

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

      <p className="apply-step">{t.step1}</p>
      <div className="order-machine-row">
        {timeSelect('o', t.open)}
        {timeSelect('c', t.close)}
      </div>
      <input type="hidden" name="open_time" value={open} />
      <input type="hidden" name="close_time" value={close} />
      <p className="small muted" style={{ margin: '4px 0 0' }}>
        {t.overnight}
      </p>
      {!ready && <p className="small muted">{t.needHours}</p>}
      {ready && (
        <>
          <p role="status" aria-live="polite" style={{ margin: '8px 0 4px' }}>
            {t.total}：<strong style={{ ...nowrap, fontSize: '1.25em' }}>{yen(total)}</strong>
          </p>
          <p className="small muted" style={{ margin: '0 0 8px' }}>
            {t.rate}
          </p>

          <p className="apply-step">{t.step2}</p>
          <label htmlFor="monthly_customers">{t.customers}</label>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <input
              id="monthly_customers"
              name="monthly_customers"
              type="number"
              inputMode="numeric"
              min={1}
              max={99999}
              step={1}
              required
              value={customers}
              onChange={(e) => setCustomers(e.target.value)}
              style={{ maxWidth: 140 }}
            />
            <span style={nowrap}>{t.perMonth}</span>
          </span>

          <p className="apply-step">{t.step3}</p>
          <div className="seg" role="radiogroup" aria-label={t.step3}>
            {[
              ['time', t.byTime],
              ['fee', t.byFee],
            ].map(([k, text]) => (
              <label key={k} className="check" style={{ display: 'inline-flex', marginRight: 16 }}>
                <input type="radio" name="cover_mode" value={k} checked={mode === k} onChange={() => setMode(k)} />
                <span>{text}</span>
              </label>
            ))}
          </div>
          {mode === 'time' ? (
            <div className="form">
              <label htmlFor="cover_time">{t.timeLabel}</label>
              <select
                id="cover_time"
                value={minutesForValue(mainValue)}
                onChange={(e) => { setMain(valueForMinutes(Number(e.target.value))); setOrder(null); }}
              >
                {durations.map((m) => (
                  <option key={m} value={m}>
                    {t.dur(m)}（{yen(valueForMinutes(m))}）
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="form">
              <label htmlFor="cover_fee">
                {t.feeLabel}：<strong style={nowrap}>{label(mainValue)}</strong>
              </label>
              <input
                id="cover_fee"
                type="range"
                min={STEP}
                max={total}
                step={STEP}
                value={mainValue}
                onChange={(e) => { setMain(Number(e.target.value)); setOrder(null); }}
                style={{ width: '100%' }}
              />
            </div>
          )}
          <input type="hidden" name="v_0_0" value={mainValue} />
          <p style={{ margin: '4px 0 0' }}>
            {t.valueIs}：<strong style={nowrap}>{label(mainValue)}</strong>
          </p>

          <div className="estimate" role="status" aria-live="polite" style={{ marginTop: 16 }}>
            <p style={{ margin: '2px 0 4px' }}>
              <strong>{t.estTitle}</strong>
            </p>
            {estimate === null ? (
              <p className="small muted" style={{ margin: 0 }}>
                {t.needCustomers}
              </p>
            ) : (
              <>
                <p style={{ margin: '0 0 4px' }}>
                  <strong className="num" style={{ ...nowrap, fontSize: '1.5em' }}>
                    {t.estMax(yen(estimate))}
                  </strong>
                </p>
                <p className="small" style={{ margin: '0 0 8px' }}>
                  <span style={nowrap}>{t.estCalc(Number(customers).toLocaleString('ja-JP'), yen(mainValue), yen(estimate))}</span>
                </p>
              </>
            )}
            <p className="small muted" style={{ margin: '0 0 12px' }}>
              {t.estNote}
            </p>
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
                    const shop = Math.min(fee, mainValue);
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
          </div>

          <p className="apply-step">{t.step4}</p>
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
              {i === 0 ? (
                <p style={{ margin: '0 0 8px' }}>
                  {t.value1}：<strong style={nowrap}>{label(mainValue)}</strong>
                  <br />
                  <span className="small muted">{t.fromAbove}</span>
                </p>
              ) : (
                slider(i, 0, t.value1)
              )}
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
          <p className="small muted">{t.fixed}</p>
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
