'use client';

// Partner application, validation value and monthly estimate (owner, 2026-12-02):
// the simulator sits in the billing card next to the text (text left, simulator right) and the
// application form further down reads the same entries, so the shop types them once.
// Validation values go in 1-hour steps = 400円 (owner, 2026-12-02; was 100円 steps).
import { createContext, useContext, useState } from 'react';
import { stayFee, parseTime, windowFee, minutesForValue, monthlyEstimate } from '@/lib/partner-rate';
import { VALUE_STEP } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';

const EXAMPLES = [30, 60, 120, 180];
const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0'));
const PRESETS = [50, 100, 200, 500];
const nowrap = { whiteSpace: 'nowrap' };

const Sim = createContext(null);

function useYen(lang) {
  const c = getContent(lang);
  return (n) => c.yen(n.toLocaleString('ja-JP'));
}

export function SimProvider({ children }) {
  const [time, setTime] = useState({ oh: '', om: '00', ch: '', cm: '00' });
  const [customers, setCustomers] = useState('');
  const [units, setUnits] = useState(1);
  const open = time.oh ? `${time.oh}:${time.om}` : '';
  const close = time.ch ? `${time.ch}:${time.cm}` : '';
  const total = windowFee(open, close);
  const maxUnits = total >= VALUE_STEP ? Math.floor(total / VALUE_STEP) : 0;
  const ready = maxUnits > 0;
  const value = ready ? Math.min(units, maxUnits) * VALUE_STEP : 0;
  const estimate = monthlyEstimate(Number(customers), value);
  return (
    <Sim.Provider value={{ time, setTime, customers, setCustomers, units, setUnits, open, close, total, maxUnits, ready, value, estimate }}>
      {children}
    </Sim.Provider>
  );
}

const useSim = () => useContext(Sim);

/** "400円（1時間）" */
function useValueLabel(lang) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  return (v) => `${yen(v)}（${t.dur(minutesForValue(v))}）`;
}

export function Simulator({ lang = 'ja' }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const s = useSim();
  const openMin = parseTime(s.open);

  const timeSelect = (prefix, legend) => (
    <fieldset className="sim-time">
      <legend>{legend}</legend>
      <span>
        <select aria-label={`${legend} ${t.hour}`} value={s.time[`${prefix}h`]} onChange={(e) => s.setTime({ ...s.time, [`${prefix}h`]: e.target.value })}>
          <option value="">--</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span>:</span>
        <select aria-label={`${legend} ${t.minute}`} value={s.time[`${prefix}m`]} onChange={(e) => s.setTime({ ...s.time, [`${prefix}m`]: e.target.value })}>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </span>
    </fieldset>
  );

  const n = Number(s.customers) || 0;
  const setN = (v) => s.setCustomers(v > 0 ? String(Math.min(v, 99999)) : '');

  return (
    <div className="sim" id="simulator">
      <p className="sim-title">{t.simTitle}</p>

      <p className="sim-step">{t.step1}</p>
      <div className="sim-times">
        {timeSelect('o', t.open)}
        {timeSelect('c', t.close)}
      </div>
      <p className="small muted sim-note">{t.overnight}</p>

      <p className="sim-step">{t.step2}</p>
      <div className="sim-count">
        <button type="button" className="sim-pm" aria-label="−10" onClick={() => setN(n - 10)} disabled={n <= 0}>
          −
        </button>
        <input
          id="sim_customers"
          aria-label={t.customers}
          type="number"
          inputMode="numeric"
          min={1}
          max={99999}
          value={s.customers}
          placeholder="0"
          onChange={(e) => s.setCustomers(e.target.value)}
        />
        <button type="button" className="sim-pm" aria-label="+10" onClick={() => setN(n + 10)}>
          +
        </button>
        <span className="small" style={nowrap}>
          {t.perMonth}
        </span>
      </div>
      <div className="sim-chips" role="group" aria-label={t.customers}>
        {PRESETS.map((p) => (
          <button key={p} type="button" className={`sim-chip${n === p ? ' on' : ''}`} onClick={() => setN(p)}>
            {p}
          </button>
        ))}
      </div>

      <p className="sim-step">{t.step3}</p>
      {!s.ready ? (
        <p className="small muted sim-note">{t.needHours}</p>
      ) : (
        <div className="sim-chips" role="radiogroup" aria-label={t.step3}>
          {Array.from({ length: s.maxUnits }, (_, k) => k + 1).map((u) => (
            <button
              key={u}
              type="button"
              role="radio"
              aria-checked={s.value === u * VALUE_STEP}
              className={`sim-chip sim-value${s.value === u * VALUE_STEP ? ' on' : ''}`}
              onClick={() => s.setUnits(u)}
            >
              <strong>{t.dur(minutesForValue(u * VALUE_STEP))}</strong>
              <span>{yen(u * VALUE_STEP)}</span>
            </button>
          ))}
        </div>
      )}

      <div className="sim-result" role="status" aria-live="polite">
        <p className="sim-result-label">{t.estTitle}</p>
        {s.estimate === null ? (
          <p className="small sim-note">{s.ready ? t.needCustomers : t.needHours}</p>
        ) : (
          <>
            <p className="sim-result-value num">{t.estMax(yen(s.estimate))}</p>
            <p className="small sim-note" style={nowrap}>
              {t.estCalc(n.toLocaleString('ja-JP'), yen(s.value), yen(s.estimate))}
            </p>
          </>
        )}
      </div>
      {s.ready && (
        <table className="small sim-table">
          <caption>{t.exTitle}</caption>
          <thead>
            <tr>
              {[t.exStay, t.exFee, t.exShop, t.exCust].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {EXAMPLES.map((m) => {
              const fee = stayFee(openMin, m);
              const shop = Math.min(fee, s.value);
              return (
                <tr key={m}>
                  {[t.dur(m), yen(fee), yen(shop), yen(fee - shop)].map((c, k) => (
                    <td key={k} className="num">
                      {c}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="small muted sim-note">{t.estNote}</p>
      <p className="small muted sim-note">{t.rate}</p>
    </div>
  );
}

/**
 * Inside the application form: the simulator's entries as form fields (open_time, close_time,
 * monthly_customers, v_0_0), then machines and buttons. Field names as before: count,
 * v_<machine>_0, v_<machine>_1 (yen).
 */
export function SimFormFields({ lang = 'ja' }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const label = useValueLabel(lang);
  const s = useSim();
  const [count, setCount] = useState(1);
  const [values, setValues] = useState(() => Array.from({ length: 5 }, () => [null, null]));
  const [second, setSecond] = useState(() => Array.from({ length: 5 }, () => false));
  const [order, setOrder] = useState(null);
  const clamp = (v) => Math.min(Math.max(v ?? s.value, VALUE_STEP), s.maxUnits * VALUE_STEP);
  const value = (i, j) => (i === 0 && j === 0 ? s.value : clamp(values[i][j]));
  const setValue = (i, j, v) => {
    setValues(values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    setOrder(null);
  };
  const filled = s.ready && s.estimate !== null;

  const pick = (i, j, text) => (
    <div className="form">
      <label htmlFor={`v_${i}_${j}`}>{text}</label>
      <select id={`v_${i}_${j}`} name={`v_${i}_${j}`} value={value(i, j)} onChange={(e) => setValue(i, j, Number(e.target.value))}>
        {Array.from({ length: s.maxUnits }, (_, k) => (k + 1) * VALUE_STEP).map((v) => (
          <option key={v} value={v}>
            {label(v)}
          </option>
        ))}
      </select>
    </div>
  );

  const showOrder = (e) => {
    const fd = new FormData(e.currentTarget.form);
    const get = (k) => String(fd.get(k) || '').trim();
    setOrder({ shop: get('company'), address: get('address'), contact: get('contact'), phone: get('phone'), email: get('email') });
  };

  return (
    <>
      <input type="hidden" name="open_time" value={s.open} />
      <input type="hidden" name="close_time" value={s.close} />
      <input type="hidden" name="monthly_customers" value={s.customers} />
      {!filled ? (
        <p className="alert" style={{ margin: 0 }}>
          {t.needSim} <a href="#simulator">{t.toSim}</a>
        </p>
      ) : (
        <>
          <p className="sim-summary">
            <span>
              {t.hours}：<strong style={nowrap}>{`${s.open} – ${s.close}`}</strong>
            </span>
            <span>
              {t.customers}：<strong style={nowrap}>{`${Number(s.customers).toLocaleString('ja-JP')} ${t.perMonth}`}</strong>
            </span>
            <span>
              {t.valueIs}：<strong style={nowrap}>{label(s.value)}</strong>
            </span>
            <a className="small" href="#simulator">
              {t.change}
            </a>
          </p>
          <input type="hidden" name="v_0_0" value={s.value} />

          <label htmlFor="count">{t.count}</label>
          <select id="count" name="count" value={count} onChange={(e) => { setCount(Number(e.target.value)); setOrder(null); }}>
            {[1, 2, 3, 4, 5].map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          {Array.from({ length: count }, (_, i) => (
            <fieldset key={i} className="order-machine">
              <legend>{t.machine.replace('{n}', i + 1)}</legend>
              {i === 0 ? (
                <p style={{ margin: '0 0 8px' }}>
                  {t.value1}：<strong style={nowrap}>{label(s.value)}</strong>
                </p>
              ) : (
                pick(i, 0, t.value1)
              )}
              <label className="check">
                <input
                  type="checkbox"
                  checked={second[i]}
                  onChange={(e) => { setSecond(second.map((x, k) => (k === i ? e.target.checked : x))); setOrder(null); }}
                />
                <span>{t.useSecond}</span>
              </label>
              {second[i] && pick(i, 1, t.value2)}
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
                  [t.hours, `${s.open} – ${s.close}`],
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
