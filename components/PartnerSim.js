'use client';

// Partner application, validation value and monthly estimate (owner, 2026-12-02):
// the simulator sits in the billing card next to the text (text left, simulator right) and the
// application form further down reads the same entries, so the shop types them once.
// Validation values follow the parking fee hour by hour from opening (owner, 2026-12-02).
import { createContext, useContext, useState } from 'react';
import { stayFee, parseTime, windowFee, coveredMinutes, monthlyEstimate } from '@/lib/partner-rate';
import { valueSteps, FULL, FULL_SUGGEST_ABOVE } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';

const EXAMPLES = [30, 60, 120, 180, 240];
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
  const [picked, setPicked] = useState(0);
  // Average time a customer parks while at the shop (owner, 2026-12-02): hours and minutes, optional.
  const [avg, setAvg] = useState({ h: '', m: '0' });
  // Longest stay the shop wants to cover, for button 2 (owner, 2026-12-02), optional
  const [long, setLong] = useState({ h: '', m: '0' });
  const open = time.oh ? `${time.oh}:${time.om}` : '';
  const close = time.ch ? `${time.ch}:${time.cm}` : '';
  const total = windowFee(open, close);
  // Values follow the real fee hour by hour from opening (owner, 2026-12-02): buttons up to the fee of the
  // opening hours, the − / + goes on along the fee curve (no fixed maximum, owner 2026-12-03).
  const steps = valueSteps(open, close);
  const ready = steps.length > 0;
  const max = ready ? steps[steps.length - 1] : 0;
  const chips = steps.filter((v) => v <= total);
  // The picked value, or the nearest choice below it when the hours change
  const value = !ready ? 0 : picked === FULL ? FULL : [...steps].reverse().find((v) => v <= picked) ?? steps[0];
  // 全額無料 (owner, 2026-12-02): the shop pays the whole fee
  const isFull = value === FULL;
  const avgMin = avg.h === '' ? 0 : Number(avg.h) * 60 + Number(avg.m);
  // Fee of the average stay from opening time, with the fee maximums; the shop pays at most this per customer.
  const avgFee = ready && avgMin > 0 ? stayFee(parseTime(open), avgMin) : 0;
  // Suggested value: the first choice that covers the average stay, never more than the fee from opening
  // to closing (owner, 2026-12-02)
  const fullCover = avgFee > 0 ? steps.find((v) => v >= avgFee) ?? max : 0;
  // When the average stay costs more than 8,400円, 全額無料 is suggested instead (owner, 2026-12-02)
  const suggestFull = avgFee > FULL_SUGGEST_ABOVE;
  const suggested = suggestFull ? FULL : avgFee > 0 ? Math.min(fullCover, total) : 0;
  const suggestCapped = avgFee > 0 && !suggestFull && suggested < fullCover;
  const longMin = long.h === '' ? 0 : Number(long.h) * 60 + Number(long.m);
  const longFee = ready && longMin > 0 ? stayFee(parseTime(open), longMin) : 0;
  // Button 2: the fee for that stay on the fee curve; 全額無料 above 8,400円 (owner, 2026-12-02)
  const suggested2 = longFee > 0 ? (longFee > FULL_SUGGEST_ABOVE ? FULL : steps.find((v) => v >= longFee) ?? max) : null;
  // A value above the suggestion (owner, 2026-12-03): the fee after the customer leaves the shop is the
  // shop's too, up to the value
  const overSuggested = typeof suggested === 'number' && suggested > 0 && (value === FULL || value > suggested);
  const perCustomer = isFull ? (avgFee > 0 ? avgFee : total) : avgFee > 0 ? Math.min(value, avgFee) : value;
  const estimate = monthlyEstimate(Number(customers), perCustomer);

  // Machines and buttons (step 4), kept here so the saved settings can include them
  const [count, setCount] = useState(1);
  const [values, setValues] = useState(() => Array.from({ length: 5 }, () => [null, null]));
  const [second, setSecond] = useState(() => Array.from({ length: 5 }, () => false));
  const clamp = (v) => (v === FULL || (v != null && steps.includes(v)) ? v : value);
  // Button 1 of machine 1 is the simulator's value; button 2 starts at the suggestion for the longest stay
  const machineValue = (i, j) => (i === 0 && j === 0 ? value : j === 1 && values[i][1] == null && suggested2 != null ? suggested2 : clamp(values[i][j]));
  const filled = ready && estimate !== null;
  const current = filled
    ? { open, close, customers, count, machines: Array.from({ length: count }, (_, i) => [machineValue(i, 0), second[i] ? machineValue(i, 1) : null]) }
    : null;
  // ご利用内容 is saved with a button and can be changed and saved again at any time (owner, 2026-12-04);
  // the application sends the saved settings.
  const [saved, setSaved] = useState(null);
  const save = () => current && setSaved(current);
  const dirty = !saved || JSON.stringify(saved) !== JSON.stringify(current);
  return (
    <Sim.Provider value={{ time, setTime, customers, setCustomers, picked, setPicked, avg, setAvg, avgMin, long, setLong, longMin, longFee, suggested2, avgFee, suggested, suggestCapped, perCustomer, open, close, total, steps, chips, max, ready, value, isFull, overSuggested, estimate, count, setCount, values, setValues, second, setSecond, machineValue, filled, current, saved, save, dirty }}>
      {children}
    </Sim.Provider>
  );
}

export const useSim = () => useContext(Sim);

/** Until when a value covers a stay that starts at opening time, with the fee maximums: "22:00まで", "翌22:00まで". */
function useUntil(lang) {
  const t = applyValuesText(lang);
  const s = useSim();
  const start = parseTime(s.open);
  return (v) => {
    if (v === FULL) return t.fullSub;
    const end = start + coveredMinutes(start, v);
    const hhmm = `${Math.floor((end % 1440) / 60)}:${String(end % 60).padStart(2, '0')}`;
    return t.until(hhmm, Math.floor(end / 1440));
  };
}

/** "1,200円（22:00まで）" */
function useValueLabel(lang) {
  const yen = useYen(lang);
  const until = useUntil(lang);
  const t = applyValuesText(lang);
  return (v) => (v === FULL ? t.full : `${yen(v)}（${until(v)}）`);
}

export function Simulator({ lang = 'ja' }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const s = useSim();
  const openMin = parseTime(s.open);
  const until = useUntil(lang);
  const closeMin = s.ready ? (parseTime(s.close) - openMin + 1440) % 1440 || 1440 : 0;
  // 30 min to 4 h, until closing, and 24 h (owner, 2026-12-02)
  const examples = [...EXAMPLES.map((m) => [m, t.dur(m)])];
  if (s.ready && !EXAMPLES.includes(closeMin)) examples.push([closeMin, t.toClose(t.dur(closeMin))]);
  if (s.ready && closeMin < 1440) examples.push([1440, t.dur(1440)]);
  examples.sort((a, b) => a[0] - b[0]);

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

  // Hours and minutes of a stay (average, or longest for button 2), optional
  const stayInput = (legend, v, set, maxH) => (
    <fieldset className="sim-time">
      <legend>{legend}</legend>
      <span>
        <input
          aria-label={`${legend} ${t.avgHours}`}
          type="number"
          inputMode="numeric"
          min={0}
          max={maxH}
          value={v.h}
          placeholder="0"
          style={{ width: 72 }}
          onChange={(e) => set({ ...v, h: e.target.value === '' ? '' : String(Math.min(Math.max(Math.floor(Number(e.target.value)) || 0, 0), maxH)) })}
        />
        <span>{t.avgHours}</span>
        <select aria-label={`${legend} ${t.minute}`} value={v.m} onChange={(e) => set({ ...v, h: v.h || '0', m: e.target.value })}>
          {['0', '15', '30', '45'].map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
        <span>{t.minute}</span>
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
      {/* Wide frame: customers and presets on one line, the two stays side by side, the value stepper next to the result (owner, 2026-12-02) */}
      <div className="sim-inline">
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
      </div>

      <div className="sim-row">
      <div>
      {stayInput(t.avgStay, s.avg, s.setAvg, 120)}
      {s.avgFee > 0 && (
        <p className="small sim-note">
          {s.suggested === FULL
            ? t.avgFeeFull(t.dur(s.avgMin), yen(s.avgFee), yen(s.max))
            : s.suggestCapped
            ? t.avgFeeCapped(t.dur(s.avgMin), yen(s.avgFee), yen(s.total), yen(s.suggested))
            : t.avgFee(t.dur(s.avgMin), yen(s.avgFee), yen(s.suggested))}
        </p>
      )}

      </div>
      <div>
      {/* Button 2 (owner, 2026-12-02): longest stay the shop wants to cover, optional */}
      {stayInput(t.longStay, s.long, s.setLong, 336)}
      <p className="small muted sim-note">{t.button2Help}</p>
      {s.longFee > 0 && (
        <p className="small sim-note">
          {s.suggested2 === FULL
            ? t.long2Full(t.dur(s.longMin), yen(s.longFee), yen(s.max))
            : t.long2(t.dur(s.longMin), yen(s.longFee), yen(s.suggested2))}
        </p>
      )}
      </div>
      </div>

      <p className="sim-step">{t.step3}</p>
      {/* No instruction here: step 1 already asks for the hours (owner, 2026-12-02) */}
      {!s.ready ? null : (
        <>
          {/* Each button: the value and until when it covers a stay from opening time, with the fee maximums (owner, 2026-12-02) */}
          <div className="sim-chips" role="radiogroup" aria-label={t.step3}>
            {s.chips.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={s.value === v}
                className={`sim-chip sim-value${s.value === v ? ' on' : ''}${s.suggested === v ? ' sim-suggested' : ''}`}
                onClick={() => s.setPicked(v)}
              >
                {s.suggested === v && <em className="sim-badge">{t.suggestedBadge}</em>}
                <strong>{yen(v)}</strong>
                <span>{until(v)}</span>
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={s.isFull}
              className={`sim-chip sim-value${s.isFull ? ' on' : ''}${s.suggested === FULL ? ' sim-suggested' : ''}`}
              onClick={() => s.setPicked(FULL)}
            >
              {s.suggested === FULL && <em className="sim-badge">{t.suggestedBadge}</em>}
              <strong>{t.full}</strong>
              <span>{t.fullSub}</span>
            </button>
          </div>
        </>
      )}
      <div className="sim-row sim-row-result">
      {s.ready && (
        <div>
          <div className="sim-count">
            <button type="button" className="sim-pm" aria-label="−" onClick={() => s.setPicked(s.isFull ? s.max : s.steps[Math.max(s.steps.indexOf(s.value) - 1, 0)])} disabled={!s.isFull && s.value <= s.steps[0]}>
              −
            </button>
            <span className="sim-value-now">
              <strong className="num" style={nowrap}>{s.isFull ? t.full : yen(s.value)}</strong> <span className="small" style={nowrap}>{until(s.value)}</span>
            </span>
            <button type="button" className="sim-pm" aria-label="+" onClick={() => s.setPicked(s.value === s.max ? FULL : s.steps[Math.min(s.steps.indexOf(s.value) + 1, s.steps.length - 1)])} disabled={s.isFull}>
              +
            </button>
          </div>
          <p className="small muted sim-note">{t.stepNote()}</p>
          {s.overSuggested && !s.isFull && <p className="small sim-note facility-note">{t.overSuggested}</p>}
          {(s.isFull || s.suggested === FULL || s.suggested2 === FULL) && <p className="small sim-note facility-note">{t.fullNote}</p>}
        </div>
      )}

      <div className="sim-result" role="status" aria-live="polite">
        <p className="sim-result-label">{t.estTitle}</p>
        {s.estimate === null ? (
          <p className="sim-result-value num">—</p>
        ) : (
          <>
            <p className="sim-result-value num">{s.avgFee > 0 || s.isFull ? t.estAvg(yen(s.estimate)) : t.estMax(yen(s.estimate))}</p>
            <p className="small sim-note" style={nowrap}>
              {t.estCalc(n.toLocaleString('ja-JP'), yen(s.perCustomer), yen(s.estimate))}
            </p>
            {s.isFull && !(s.avgFee > 0) && <p className="small sim-note">{t.estFull}</p>}
          </>
        )}
      </div>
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
            {examples.map(([m, name]) => {
              const fee = stayFee(openMin, m);
              const shop = s.isFull ? fee : Math.min(fee, s.value);
              return (
                <tr key={m}>
                  {[name, yen(fee), yen(shop), yen(fee - shop)].map((c, k) => (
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
      <p className="small muted sim-note">{t.rate}</p>
    </div>
  );
}

/**
 * Step 1 ご利用内容, under the simulator (owner, 2026-12-04): machines and buttons, then the save
 * button. These fields have no names; the application form sends the saved settings (SavedFields).
 */
export function MachineFields({ lang = 'ja' }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const label = useValueLabel(lang);
  const s = useSim();
  const { count, second, machineValue: value } = s;
  const [order, setOrder] = useState(null);
  const setValue = (i, j, v) => {
    s.setValues(s.values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    setOrder(null);
  };

  const pick = (i, j, text) => (
    <div className="form">
      <label htmlFor={`v_${i}_${j}`}>{text}</label>
      <select id={`v_${i}_${j}`} value={value(i, j)} onChange={(e) => setValue(i, j, e.target.value === FULL ? FULL : Number(e.target.value))}>
        {s.steps.map((v) => (
          <option key={v} value={v}>
            {label(v)}
          </option>
        ))}
        <option value={FULL}>{label(FULL)}</option>
      </select>
    </div>
  );

  // The order preview uses the shop details typed in the form below, when there are any
  const showOrder = () => {
    const form = document.getElementById('apply-form');
    const fd = form ? new FormData(form) : null;
    const get = (k) => (fd ? String(fd.get(k) || '').trim() : '');
    setOrder({ shop: get('company'), address: get('address'), contact: get('contact'), phone: get('phone'), email: get('email') });
  };

  return (
    <div className="sim-machines form">
      <p className="sim-step">{t.step4}</p>
      {!s.filled ? (
        <p className="alert" style={{ margin: 0 }}>
          {t.needSim}
        </p>
      ) : (
        <>
          <div className="apply-row">
            <label htmlFor="count">{t.count}</label>
            <select id="count" value={count} onChange={(e) => { s.setCount(Number(e.target.value)); setOrder(null); }}>
              {[1, 2, 3, 4, 5].map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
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
                  onChange={(e) => { s.setSecond(second.map((x, k) => (k === i ? e.target.checked : x))); setOrder(null); }}
                />
                <span>{t.useSecond}</span>
                {s.suggested2 != null && <span className="small muted">{t.suggested2Hint(label(s.suggested2))}</span>}
              </label>
              {second[i] && pick(i, 1, t.value2)}
            </fieldset>
          ))}
          {Array.from({ length: count }, (_, i) => [value(i, 0), second[i] ? value(i, 1) : null]).flat().includes(FULL) && !(s.isFull || s.suggested === FULL || s.suggested2 === FULL) && (
            <p className="small facility-note">{t.fullNote}</p>
          )}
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
                        {t.button(1)}：{value(i, 0) === FULL ? t.full : yen(value(i, 0))}
                      </span>
                      {second[i] && (
                        <span style={{ ...nowrap, display: 'block' }}>
                          {t.button(2)}：{value(i, 1) === FULL ? t.full : yen(value(i, 1))}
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
      <div className="sim-save">
        <button className="btn btn-primary" type="button" onClick={s.save} disabled={!s.filled || !s.dirty}>
          {t.save}
        </button>
        {s.filled && (
          <span className={s.dirty ? 'small warn' : 'small ok'} role="status">
            {s.dirty ? (s.saved ? t.unsaved : '') : `✓ ${t.saved}`}
          </span>
        )}
      </div>
    </div>
  );
}

/** Inside the application form: the saved ご利用内容 as hidden fields (names as before). */
export function SavedFields() {
  const { saved } = useSim();
  if (!saved) return null;
  return (
    <>
      <input type="hidden" name="open_time" value={saved.open} />
      <input type="hidden" name="close_time" value={saved.close} />
      <input type="hidden" name="monthly_customers" value={saved.customers} />
      <input type="hidden" name="count" value={saved.count} />
      {saved.machines.map(([a, b], i) => (
        <span key={i}>
          <input type="hidden" name={`v_${i}_0`} value={a} />
          {b != null && <input type="hidden" name={`v_${i}_1`} value={b} />}
        </span>
      ))}
    </>
  );
}
