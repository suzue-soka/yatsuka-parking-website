'use client';

// Partner application, validation value and monthly estimate (owner, 2026-12-02):
// the simulator sits in the billing card next to the text (simulator left, text right) and the
// application form further down reads the same entries, so the shop types them once.
// Validation values follow the parking fee hour by hour from opening (owner, 2026-12-02).
import { createContext, useContext, useState } from 'react';
import { stayFee, parseTime, windowFee, coveredMinutes } from '@/lib/partner-rate';
import { FREE_MINUTES } from '@/lib/fees';
import { valueSteps, FULL, FULL_SUGGEST_ABOVE } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0'));
// Two buttons on each machine, up to five machines
const MAX_TYPES = 10;
const nowrap = { whiteSpace: 'nowrap' };
const newType = () => ({ h: '', m: '0', n: '', pick: null });
// Shortest visit a customer type can have (owner, 2026-12-06): the first quarter hour past the free time,
// 30 minutes with 20 minutes free. Shorter visits cost nothing, so they are not offered.
const QUARTERS = ['0', '15', '30', '45'];
const MIN_VISIT = QUARTERS.map(Number).find((m) => m > FREE_MINUTES) ?? 60;
const minutesFor = (h) => (h === '' ? ['0', ...QUARTERS.filter((m) => Number(m) >= MIN_VISIT)] : Number(h) === 0 ? QUARTERS.filter((m) => Number(m) >= MIN_VISIT) : QUARTERS);

const Sim = createContext(null);

function useYen(lang) {
  const c = getContent(lang);
  return (n) => c.yen(n.toLocaleString('ja-JP'));
}

// Calculation (owner, 2026-12-05): the shop enters each type of customer with the time they spend at the
// shop and how many come in a month. A type's parking cost is the fee for that time from opening; the
// value that covers it is the smallest choice at or above the cost; a button's total is customers × cost;
// the grand total is the sum. It is the most the month can cost: the invoice bills the real parking time.
// `initial` ({ open, close } as "HH:MM") fills the opening hours, for a shop that already has machines.
export function SimProvider({ children, initial }) {
  const hm = (v) => (/^\d{1,2}:\d{2}$/.test(v || '') ? v.padStart(5, '0').split(':') : ['', '00']);
  const [time, setTime] = useState(() => {
    const [oh, om] = hm(initial?.open);
    const [ch, cm] = hm(initial?.close);
    // Minutes outside the 5-minute list fall back to 00
    const five = (m) => (MINUTES.includes(m) ? m : '00');
    return { oh, om: five(om), ch, cm: five(cm) };
  });
  const [types, setTypes] = useState(() => [newType()]);
  const open = time.oh ? `${time.oh}:${time.om}` : '';
  const close = time.ch ? `${time.ch}:${time.cm}` : '';
  const total = windowFee(open, close);
  // Values follow the real fee hour by hour from opening (owner, 2026-12-02), no fixed maximum (2026-12-03)
  const steps = valueSteps(open, close);
  const ready = steps.length > 0;
  const max = ready ? steps[steps.length - 1] : 0;
  const start = parseTime(open);
  const windowMin = ready ? (parseTime(close) - start + 1440) % 1440 || 1440 : 0;
  const rows = types.map((ty) => {
    const minutes = ty.h === '' ? 0 : Number(ty.h) * 60 + Number(ty.m);
    const n = Number(ty.n);
    // A visit inside the free time costs nothing, so it needs no button
    const free = minutes > 0 && minutes <= FREE_MINUTES;
    const cost = ready && minutes > 0 && !free ? stayFee(start, minutes) : 0;
    // 全額無料 when the visit costs more than 8,400円 (owner, 2026-12-02); never more than the fee from
    // opening to closing (owner, 2026-12-02)
    const cover = cost > 0 ? steps.find((v) => v >= cost) ?? max : 0;
    const capped = cost > 0 ? [...steps].reverse().find((v) => v <= Math.min(cover, total)) ?? cover : 0;
    const suggested = cost > FULL_SUGGEST_ABOVE ? FULL : capped;
    const value = ty.pick === FULL || (ty.pick != null && steps.includes(ty.pick)) ? ty.pick : suggested;
    // Above the suggestion (owner, 2026-12-06: warn, do not block) the most the shop can pay per customer is
    // the value itself; otherwise at most the value and never more than the fee of the visit
    const over = value !== FULL && suggested !== FULL && value > suggested;
    const per = value === FULL ? cost : over ? value : Math.min(value, cost);
    const done = (cost > 0 || (ready && free)) && Number.isInteger(n) && n >= 1 && n <= 99999;
    return { ...ty, minutes, count: n, cost, free, suggested, value, per, over, done, total: done ? n * per : 0 };
  });
  const filled = ready && rows.every((r) => r.done) && rows.some((r) => !r.free);
  // One button for each different value, in the order of the types; types with the same value share it
  const buttons = [];
  if (filled) {
    rows.forEach((r, k) => {
      if (r.free) return;
      const b = buttons.find((x) => x.value === r.value);
      if (b) b.types.push(k);
      else buttons.push({ value: r.value, types: [k] });
    });
  }
  const buttonOf = (k) => buttons.findIndex((b) => b.types.includes(k));
  const needed = Math.max(Math.ceil(buttons.length / 2), 1);
  const customers = filled ? String(rows.reduce((a, r) => a + r.count, 0)) : '';
  const estimate = filled ? rows.reduce((a, r) => a + r.total, 0) : null;

  // Machines and buttons (step 4), kept here so the saved settings can include them
  const [extra, setExtra] = useState(1);
  // Extra machines, or buttons without a customer type, must be confirmed before saving (owner, 2026-12-06)
  const [confirmed, setConfirmed] = useState(false);
  const count = Math.min(Math.max(extra, needed), 5);
  const [values, setValues] = useState(() => Array.from({ length: 5 }, () => [null, null]));
  const [second, setSecond] = useState(() => Array.from({ length: 5 }, () => false));
  const first = buttons[0]?.value ?? 0;
  const clamp = (v) => (v === FULL || (v != null && steps.includes(v)) ? v : first);
  // A button that the simulator set shows its value; the others are the shop's own choice
  const bound = (i, j) => i * 2 + j < buttons.length;
  const machineValue = (i, j) => (bound(i, j) ? buttons[i * 2 + j].value : clamp(values[i][j]));
  const hasSecond = (i) => bound(i, 1) || second[i];
  const current = filled
    ? { open, close, customers, count, machines: Array.from({ length: count }, (_, i) => [machineValue(i, 0), hasSecond(i) ? machineValue(i, 1) : null]) }
    : null;
  // ご利用内容 is saved with a button and can be changed and saved again at any time (owner, 2026-12-04);
  // the application sends the saved settings.
  const [saved, setSaved] = useState(null);
  const own = Array.from({ length: count }, (_, i) => [0, 1].some((j) => !bound(i, j) && (j === 0 || second[i]))).some(Boolean);
  const needConfirm = filled && own;
  const save = () => current && (!needConfirm || confirmed) && setSaved(current);
  const dirty = !saved || JSON.stringify(saved) !== JSON.stringify(current);
  return (
    <Sim.Provider value={{ time, setTime, types, setTypes, rows, buttons, buttonOf, needed, windowMin, needConfirm, confirmed, setConfirmed, open, close, total, steps, max, ready, estimate, count, setCount: setExtra, values, setValues, second, setSecond, bound, hasSecond, machineValue, filled, current, saved, save, dirty }}>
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

/** Drawing of one QR discount ticket machine: which button is used for what, and which stays unused. */
function MachineDiagram({ index, lang }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const s = useSim();
  const slots = [0, 1].map((j) => s.buttons[index * 2 + j] || null);
  return (
    <div className="simx-machine">
      <p className="simx-machine-name">{t.machine.replace('{n}', index + 1)}</p>
      <div className="simx-machine-row">
        <div className="simx-body" aria-hidden="true">
          <span className="simx-slot">
            <span className="simx-ticket" />
          </span>
          {slots.map((b, j) => (
            <span key={`${j}-${b ? b.value : 'off'}`} className={`simx-btn${b ? ' on' : ''}`}>
              {j + 1}
            </span>
          ))}
        </div>
        <ul className="simx-uses">
          {slots.map((b, j) => (
            <li key={j} className={b ? '' : 'off'}>
              <strong style={nowrap}>{t.button(j + 1)}</strong>
              {b ? (
                <>
                  <span className="num simx-uses-value" style={nowrap}>
                    {b.value === FULL ? t.full : yen(b.value)}
                  </span>
                  <span className="simx-tags">
                    {b.types.map((k) => (
                      <span key={k} className="simx-tag">
                        {t.type(k + 1)}
                      </span>
                    ))}
                  </span>
                </>
              ) : (
                <span style={nowrap}>{t.unused}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Simulator({ lang = 'ja' }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const s = useSim();
  const label = useValueLabel(lang);
  const setType = (k, patch) => s.setTypes(s.types.map((ty, i) => (i === k ? { ...ty, ...patch } : ty)));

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

  const longest = Math.max(...s.rows.map((r) => r.minutes), 1);
  const someCustomerPays = s.rows.some((r) => r.done && r.value !== FULL && r.per < r.cost);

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
      <p className="small muted sim-note">{t.typesHelp}</p>
      {/* One row for each type of customer (owner, 2026-12-05): time at the shop and customers a month */}
      <div className="simx-types">
        {s.types.map((ty, k) => {
          const name = t.type(k + 1);
          return (
            <div key={k} className="simx-type" role="group" aria-label={name}>
              <span className="simx-tag">{name}</span>
              <span className="simx-field">
                <span className="simx-label">{t.visit}</span>
                <input
                  aria-label={`${name} ${t.visit} ${t.avgHours}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={336}
                  value={ty.h}
                  placeholder="0"
                  onChange={(e) => {
                    const h = e.target.value === '' ? '' : String(Math.min(Math.max(Math.floor(Number(e.target.value)) || 0, 0), 336));
                    // 0 hours starts at the shortest visit; the minutes kept otherwise
                    setType(k, { pick: null, h, m: minutesFor(h).includes(ty.m) ? ty.m : minutesFor(h)[0] });
                  }}
                />
                <span>{t.avgHours}</span>
                <select aria-label={`${name} ${t.visit} ${t.minute}`} value={ty.m} onChange={(e) => setType(k, { pick: null, h: ty.h || '0', m: e.target.value })}>
                  {minutesFor(ty.h).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <span>{t.minute}</span>
              </span>
              <span className="simx-field">
                <span className="simx-label">{t.customersShort}</span>
                <input
                  aria-label={`${name} ${t.customers}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99999}
                  value={ty.n}
                  placeholder="0"
                  onChange={(e) => setType(k, { n: e.target.value })}
                />
                <span style={nowrap}>{t.perMonth}</span>
              </span>
              {s.types.length > 1 && (
                <button type="button" className="simx-remove" aria-label={`${name} ${t.removeType}`} onClick={() => s.setTypes(s.types.filter((_, i) => i !== k))}>
                  ×
                </button>
              )}
            </div>
          );
        })}
      </div>
      {s.types.length < MAX_TYPES && (
        <button type="button" className="simx-add" onClick={() => s.setTypes([...s.types, newType()])}>
          ＋ {t.addType}
        </button>
      )}

      {/* No instruction here: steps 1 and 2 already ask for the entries (owner, 2026-12-02) */}
      {!s.filled && s.ready && s.rows.every((r) => r.done && r.free) && <p className="small sim-note simx-warn">{t.freeVisit(FREE_MINUTES)}</p>}
      {s.filled && (
        <>
          <p className="sim-step">{t.step3}</p>
          <div className="simx-machines">
            {Array.from({ length: s.needed }, (_, i) => (
              <MachineDiagram key={i} index={i} lang={lang} />
            ))}
          </div>
          {s.buttons.length === 1 && <p className="small sim-note">{t.oneButton}</p>}

          <div className="simx-results">
            {s.rows.map((r, k) => {
              const paid = Math.min(r.per, r.cost);
              const share = r.cost > 0 ? paid / r.cost : 1;
              return (
                <div key={k} className="simx-res">
                  <p className="simx-res-head">
                    <span className="simx-tag">{t.type(k + 1)}</span>
                    {!r.free && <span style={nowrap}>{t.costLine(t.dur(r.minutes), yen(r.cost))}</span>}
                  </p>
                  {r.free ? <p className="small sim-note simx-warn">{t.freeVisit(FREE_MINUTES)}</p> : <>
                  {/* The fee of the visit as a bar: the shop's part and, when the value is lower, the customer's */}
                  <div className="simx-bar" style={{ width: `${Math.max((r.minutes / longest) * 100, 40)}%` }} aria-hidden="true">
                    <span className="simx-bar-shop" style={{ width: `${share * 100}%` }}>
                      {yen(paid)}
                    </span>
                    {share < 1 && <span className="simx-bar-cust">{yen(r.cost - paid)}</span>}
                  </div>
                  <div className="simx-res-line">
                    <label className="simx-field">
                      <span className="simx-label">
                        {t.button((s.buttonOf(k) % 2) + 1)}
                        {s.needed > 1 ? `（${t.machine.replace('{n}', Math.floor(s.buttonOf(k) / 2) + 1)}）` : ''}
                        {r.value === r.suggested && <em className="simx-star">★ {t.suggestedBadge}</em>}
                      </span>
                      <select aria-label={`${t.type(k + 1)} ${t.valueIs}`} value={r.value} onChange={(e) => setType(k, { pick: e.target.value === FULL ? FULL : Number(e.target.value) })}>
                        {s.steps.map((v) => (
                          <option key={v} value={v}>
                            {v === r.suggested ? '★ ' : ''}
                            {label(v)}
                          </option>
                        ))}
                        <option value={FULL}>
                          {r.suggested === FULL ? '★ ' : ''}
                          {label(FULL)}
                        </option>
                      </select>
                    </label>
                    <span className="num simx-calc" style={nowrap}>
                      {t.estCalc(r.count.toLocaleString('ja-JP'), yen(r.per), yen(r.total))}
                    </span>
                  </div>
                  </>}
                  {/* Warnings, never blocking (owner, 2026-12-06) */}
                  {!r.free && r.minutes > s.windowMin && <p className="small sim-note simx-warn">{t.longVisit}</p>}
                  {!r.free && share < 1 && <p className="small sim-note simx-warn">{t.underNote(yen(r.cost - paid))}</p>}
                  {r.over && <p className="small sim-note simx-warn">{t.overSuggested}</p>}
                  {r.value === FULL && <p className="small sim-note simx-warn">{t.fullNote}</p>}
                </div>
              );
            })}
          </div>
          {someCustomerPays && (
            <p className="small simx-legend">
              <span className="simx-key shop" /> {t.exShop}
              <span className="simx-key cust" /> {t.exCust}
            </p>
          )}

          <div className="sim-result" role="status" aria-live="polite">
            <p className="sim-result-label">{t.estTitle}</p>
            <p className="sim-result-value num">{t.estAvg(yen(s.estimate))}</p>
            <p className="small sim-note">{t.maxNote}</p>
          </div>
        </>
      )}
      <p className="small muted sim-note">{t.rate}</p>
    </div>
  );
}

/**
 * Step 1 ご利用内容, under the simulator (owner, 2026-12-04): machines and buttons, then the save
 * button. These fields have no names; the application form sends the saved settings (SavedFields).
 */
// `mode="change"` (settings change in the portal): no order preview and no first-order conditions.
export function MachineFields({ lang = 'ja', mode = 'order' }) {
  const t = applyValuesText(lang);
  const yen = useYen(lang);
  const label = useValueLabel(lang);
  const s = useSim();
  const { count, second, machineValue: value } = s;
  const from = s.needed;
  const [order, setOrder] = useState(null);
  const setValue = (i, j, v) => {
    s.setValues(s.values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    s.setConfirmed(false);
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
            <select id="count" value={count} onChange={(e) => { s.setCount(Number(e.target.value)); s.setConfirmed(false); setOrder(null); }}>
              {[1, 2, 3, 4, 5].filter((k) => k >= from).map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          {Array.from({ length: count }, (_, i) => (
            <fieldset key={i} className="order-machine">
              <legend>{t.machine.replace('{n}', i + 1)}</legend>
              {/* Buttons set by the simulator show their value; any other button is the shop's choice */}
              {s.bound(i, 0) ? (
                <p style={{ margin: '0 0 8px' }}>
                  {t.value1}：<strong style={nowrap}>{label(value(i, 0))}</strong>
                </p>
              ) : (
                pick(i, 0, t.value1)
              )}
              {s.bound(i, 1) ? (
                <p style={{ margin: '0 0 8px' }}>
                  {t.value2}：<strong style={nowrap}>{label(value(i, 1))}</strong>
                </p>
              ) : (
                <>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={second[i]}
                      onChange={(e) => { s.setSecond(second.map((x, k) => (k === i ? e.target.checked : x))); s.setConfirmed(false); setOrder(null); }}
                    />
                    <span>{t.useSecond}</span>
                  </label>
                  {second[i] && pick(i, 1, t.value2)}
                </>
              )}
              {s.hasSecond(i) && value(i, 0) === value(i, 1) && <p className="small simx-warn">{t.sameButtons}</p>}
            </fieldset>
          ))}
          {Array.from({ length: count }, (_, i) => [0, 1].some((j) => !s.bound(i, j) && (j === 0 || second[i]) && value(i, j) === FULL)).some(Boolean) && (
            <p className="small simx-warn">{t.fullNote}</p>
          )}
          {s.needConfirm && (
            <div className="simx-confirm">
              <p className="small" style={{ margin: 0 }}>{t.ownNote}</p>
              <label className="check">
                <input type="checkbox" checked={s.confirmed} onChange={(e) => s.setConfirmed(e.target.checked)} />
                <span>{t.ownConfirm}</span>
              </label>
            </div>
          )}
          {mode === 'order' && <p className="small muted" style={{ margin: 0 }}>{t.orderTerms}</p>}
          {mode === 'order' && (
            <button className="btn" type="button" onClick={showOrder}>
              {t.order}
            </button>
          )}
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
                      {s.hasSecond(i) && (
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
        <button className="btn btn-primary" type="button" onClick={s.save} disabled={!s.filled || !s.dirty || (s.needConfirm && !s.confirmed)}>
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
