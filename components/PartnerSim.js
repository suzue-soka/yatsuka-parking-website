'use client';

// Partner application, validation value and monthly estimate (owner, 2026-12-02):
// the simulator sits in the billing card next to the text (simulator left, text right) and the
// application form further down reads the same entries, so the shop types them once.
// Validation values follow the parking fee hour by hour from opening (owner, 2026-12-02).
import { createContext, useContext, useEffect, useState } from 'react';
import { stayFee, parseTime, windowFee, hoursForValue } from '@/lib/partner-rate';
import { FREE_MINUTES } from '@/lib/fees';
import { valueSteps, FULL, FULL_SUGGEST_ABOVE } from '@/lib/value-items';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';
import { partnerProgramText } from '@/lib/content/partner-program';
import { DAYS, MAX_PERIODS, longestPeriod, cleanSchedule, periodMinutes, dayName } from '@/lib/schedule';

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0'));
// Two buttons on each machine, up to five machines
const MAX_TYPES = 10;
const nowrap = { whiteSpace: 'nowrap' };
// A customer type (owner, 2026-12-06): the visit is a whole number of hours from 1 hour, or the whole
// opening time (`all`). Partial hours are not offered, so the values stay on the hourly fee steps.
const newType = () => ({ h: '', m: '0', n: '', pick: null, all: false });

// The value lists show the values near the one in use; the others appear with the 「すべて表示」 tick
// (owner, 2026-12-06: a 1-hour visit listed 129 values, up to 14 days). `keep` values always stay listed.
const NEAR_EXTRA = 3;
export function nearSteps(steps, ...keep) {
  const nums = keep.filter((v) => typeof v === 'number' && v > 0);
  const top = Math.max(steps[0] ?? 0, ...nums.filter((v) => steps.includes(v)));
  const i = steps.findIndex((v) => v >= top);
  return steps.filter((v, k) => k <= i + NEAR_EXTRA || nums.includes(v));
}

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
// `persist` (a storage key) keeps the entries in this browser tab, so a reload does not empty the
// application (owner, 2026-12-06). `initial.types` fills the customer types of the last request.
export function SimProvider({ children, initial, persist }) {
  const hm = (v) => (/^\d{1,2}:\d{2}$/.test(v || '') ? v.padStart(5, '0').split(':') : ['', '00']);
  // Opening hours are a list of periods (owner, 2026-12-06): lunch breaks, other hours by weekday or on
  // public holidays. The first one starts with every day ticked; the calculation uses the longest period.
  const five = (m) => (MINUTES.includes(m) ? m : '00');
  const onePeriod = (o, c, days = DAYS) => {
    const [oh, om] = hm(o);
    const [ch, cm] = hm(c);
    // Minutes outside the 5-minute list fall back to 00
    return { days: [...days], oh, om: five(om), ch, cm: five(cm) };
  };
  const [periods, setPeriods] = useState(() => {
    const list = cleanSchedule(initial?.periods);
    return list ? list.map((x) => onePeriod(x.open, x.close, x.days)) : [onePeriod(initial?.open, initial?.close)];
  });
  const asTimes = (x) => ({ days: x.days, open: x.oh ? `${x.oh}:${x.om}` : '', close: x.ch ? `${x.ch}:${x.cm}` : '' });
  const schedule = cleanSchedule(periods.map(asTimes));
  const longest = longestPeriod(periods.map(asTimes));
  const longestIndex = longest ? periods.findIndex((x) => { const y = asTimes(x); return y.open === longest.open && y.close === longest.close; }) : -1;
  const time = longest ? { oh: longest.open.slice(0, 2), om: longest.open.slice(3), ch: longest.close.slice(0, 2), cm: longest.close.slice(3) } : { oh: '', om: '00', ch: '', cm: '00' };
  const [types, setTypes] = useState(() => {
    const list = (Array.isArray(initial?.types) ? initial.types : [])
      .filter((ty) => ty && /^\d{1,3}$/.test(String(ty.h)) && /^\d{1,5}$/.test(String(ty.n)))
      .slice(0, MAX_TYPES)
      // Types saved before whole hours (with minutes) are rounded up to the next hour
      .map((ty) => ({ h: String(Math.max(Number(ty.h) + (Number(ty.m) > 0 ? 1 : 0), 1)), m: '0', n: String(ty.n), pick: ty.pick === FULL || Number.isInteger(ty.pick) ? ty.pick : null, all: ty.all === true }));
    return list.length ? list : [newType()];
  });
  const [allValues, setAllValues] = useState(false);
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
    const minutes = ty.all ? windowMin : ty.h === '' ? 0 : Number(ty.h) * 60;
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
    return { ...ty, minutes, count: n, cost, cover, free, suggested, value, per, over, done, total: done ? n * per : 0 };
  });
  // Every period entered must be complete (days and both times) before the settings can be saved
  const filled = ready && Boolean(schedule) && rows.every((r) => r.done) && rows.some((r) => !r.free);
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
  // `types` rides along so a later settings change can start from the same customer types
  const current = filled
    ? {
        open,
        close,
        periods: schedule,
        customers,
        count,
        machines: Array.from({ length: count }, (_, i) => [machineValue(i, 0), hasSecond(i) ? machineValue(i, 1) : null]),
        types: rows.map((r) => ({ h: r.all ? '1' : r.h, m: '0', n: String(r.count), pick: r.pick, all: !!r.all })),
      }
    : null;
  // ご利用内容 is saved with a button and can be changed and saved again at any time (owner, 2026-12-04);
  // the application sends the saved settings.
  const [saved, setSaved] = useState(null);
  const own = Array.from({ length: count }, (_, i) => [0, 1].some((j) => !bound(i, j) && (j === 0 || second[i]))).some(Boolean);
  const needConfirm = filled && own;
  const save = () => current && (!needConfirm || confirmed) && setSaved(current);
  const dirty = !saved || JSON.stringify(saved) !== JSON.stringify(current);
  // Kept in this tab until the application is sent (sessionStorage: gone when the tab closes)
  const [restored, setRestored] = useState(!persist);
  useEffect(() => {
    if (!persist) return;
    try {
      const v = JSON.parse(window.sessionStorage.getItem(persist) || 'null');
      if (v && typeof v === 'object') {
        if (Array.isArray(v.periods) && v.periods.length) setPeriods(v.periods);
        else if (v.time) setPeriods([{ days: [...DAYS], ...v.time }]);
        if (Array.isArray(v.types) && v.types.length) setTypes(v.types);
        if (Number.isInteger(v.extra)) setExtra(v.extra);
        if (Array.isArray(v.values)) setValues(v.values);
        if (Array.isArray(v.second)) setSecond(v.second);
        if (v.confirmed) setConfirmed(true);
        if (v.saved) setSaved(v.saved);
      }
    } catch {
      // Unreadable or blocked storage: start empty
    }
    setRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!persist || !restored) return;
    try {
      window.sessionStorage.setItem(persist, JSON.stringify({ periods, types, extra, values, second, confirmed, saved }));
    } catch {
      // Storage full or blocked: the form still works
    }
  }, [persist, restored, periods, types, extra, values, second, confirmed, saved]);
  const forget = () => {
    try {
      if (persist) window.sessionStorage.removeItem(persist);
    } catch {
      // nothing to forget
    }
  };
  return (
    <Sim.Provider value={{ time, periods, setPeriods, schedule, longestIndex, types, setTypes, rows, buttons, buttonOf, needed, windowMin, needConfirm, confirmed, setConfirmed, allValues, setAllValues, forget, open, close, total, steps, max, ready, estimate, count, setCount: setExtra, values, setValues, second, setSecond, bound, hasSecond, machineValue, filled, current, saved, save, dirty }}>
      {children}
    </Sim.Provider>
  );
}

export const useSim = () => useContext(Sim);

/** "1時間（400円）", or "3〜12時間（1,200円）" when several hours cost the same (owner, 2026-12-06: hours first). */
function useValueLabel(lang) {
  const yen = useYen(lang);
  const t = applyValuesText(lang);
  const s = useSim();
  const start = parseTime(s.open);
  return (v) => (v === FULL ? t.full : t.hoursValue(...hoursForValue(start, v), yen(v)));
}

// Example played beside the simulator until the shop enters its own hours: open 10:00-20:00, with a
// 1-hour and a 3-hour customer type
const DEMO = { open: '10:00', close: '20:00', visits: [1, 3] };

/** Drawing beside the simulator (owner, 2026-12-07): a 24-hour line with the rate bands, the opening hours,
 *  each customer type's visit from opening and the amount its button gets. Until the shop enters its own
 *  hours it plays an example in a loop; after that it follows the entries. */
export function DayDiagram({ lang }) {
  const t = applyValuesText(lang);
  const c = t.chart;
  const d = partnerProgramText(lang).demo;
  const yen = useYen(lang);
  const s = useSim();
  const pct = (m) => `${(m / 1440) * 100}%`;
  // A span that passes midnight is drawn as two pieces
  const pieces = (from, len) => {
    const l = Math.min(len, 1440);
    return from + l <= 1440 ? [[from, l]] : [[from, 1440 - from], [0, from + l - 1440]];
  };
  const bars = (from, len, cls) => pieces(from, len).map(([a, l], i) => <span key={i} className={`ppd-bar ${cls}`} style={{ left: pct(a), width: pct(l) }} />);
  const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const periods = s.periods
    .map((x, k) => ({ k, a: x.oh ? parseTime(`${x.oh}:${x.om}`) : null, b: x.ch ? parseTime(`${x.ch}:${x.cm}`) : null }))
    .filter((x) => x.a != null && x.b != null);
  const start = s.ready ? parseTime(s.open) : null;
  const visits = s.rows.map((r, k) => ({ ...r, k })).filter((r) => start != null && r.minutes > 0);
  const demo = !periods.length;
  const from = parseTime(DEMO.open);
  return (
    <div className={`pp-demo${demo ? ' is-demo' : ''}`}>
      <h3>{demo ? d.title : c.title}</h3>
      <div className="ppd" aria-hidden="true">
        <div className="ppd-row">
          <span className="ppd-label">{c.band}</span>
          <span className="ppd-track">
            <span className="ppd-band night" style={{ left: 0, width: pct(480) }}>{c.night}</span>
            <span className="ppd-band day" style={{ left: pct(480), width: pct(840) }}>{c.day}</span>
            <span className="ppd-band night" style={{ left: pct(1320), width: pct(120) }} />
          </span>
          <span />
        </div>
        {demo ? (
          <>
            <div className="ppd-row">
              <span className="ppd-label">{d.open}</span>
              <span className="ppd-track">{bars(from, parseTime(DEMO.close) - from, 'open')}</span>
              <span className="ppd-val open num" style={nowrap}>{DEMO.open}-{DEMO.close}</span>
            </div>
            {DEMO.visits.map((h, i) => (
              <div className="ppd-row" key={h}>
                <span className="ppd-label">{d.visit(h)}</span>
                <span className="ppd-track">{bars(from, h * 60, `visit v${i + 1}`)}</span>
                <span className={`ppd-val v${i + 1}`} style={nowrap}>
                  {d.button(i + 1)} <strong className="num">{yen(stayFee(from, h * 60))}</strong>
                </span>
              </div>
            ))}
          </>
        ) : (
          <>
            {periods.map((x) => (
              <div className="ppd-row" key={`p${x.k}`}>
                <span className="ppd-label">{s.periods.length > 1 ? t.period(x.k + 1) : d.open}</span>
                <span className="ppd-track">{bars(x.a, (x.b - x.a + 1440) % 1440 || 1440, x.k === s.longestIndex || s.periods.length === 1 ? 'open' : 'open other')}</span>
                <span className="ppd-val num" style={nowrap}>{clock(x.a)}-{clock(x.b)}</span>
              </div>
            ))}
            {visits.map((r) => (
              <div className="ppd-row" key={`v${r.k}`}>
                <span className="ppd-label">{t.type(r.k + 1)}</span>
                <span className="ppd-track">{bars(start, r.minutes, 'visit')}</span>
                <span className="ppd-val" style={nowrap}>
                  {s.filled && !r.free && (
                    <>
                      {d.button(s.buttonOf(r.k) + 1)} <strong className="num">{r.value === FULL ? t.full : yen(r.value)}</strong>
                    </>
                  )}
                </span>
              </div>
            ))}
          </>
        )}
        <div className="ppd-row ppd-axis">
          <span />
          <span className="ppd-track">
            {[0, 6, 12, 18, 24].map((h) => (
              <span key={h} className="num" style={{ left: pct(h * 60) }}>{h}</span>
            ))}
          </span>
          <span />
        </div>
      </div>
      <p className="ppd-note">{d.note}</p>
    </div>
  );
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

  const setPeriod = (k, patch) => s.setPeriods(s.periods.map((x, i) => (i === k ? { ...x, ...patch } : x)));
  const timeSelect = (k, prefix, legend) => (
    <fieldset className="sim-time">
      <legend>{legend}</legend>
      <span>
        <select aria-label={`${legend} ${t.hour}`} value={s.periods[k][`${prefix}h`]} onChange={(e) => setPeriod(k, { [`${prefix}h`]: e.target.value })}>
          <option value="">--</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span>:</span>
        <select aria-label={`${legend} ${t.minute}`} value={s.periods[k][`${prefix}m`]} onChange={(e) => setPeriod(k, { [`${prefix}m`]: e.target.value })}>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </span>
    </fieldset>
  );
  const periodDone = (x) => x.days.length > 0 && periodMinutes({ open: x.oh ? `${x.oh}:${x.om}` : '', close: x.ch ? `${x.ch}:${x.cm}` : '' }) > 0;

  const longest = Math.max(...s.rows.map((r) => r.minutes), 1);
  const someCustomerPays = s.rows.some((r) => r.done && r.value !== FULL && r.per < r.cost);

  return (
    <div className="sim" id="simulator">
      <p className="sim-title">{t.simTitle}</p>

      <p className="sim-step">{t.step1}</p>
      {/* One block for each period: the days it applies to, opening and closing time (owner, 2026-12-06) */}
      <div className="simx-periods">
        {s.periods.map((x, k) => (
          <div key={k} className={`simx-period${s.periods.length > 1 && k === s.longestIndex ? ' is-used' : ''}`} role="group" aria-label={t.period(k + 1)}>
            <div className="simx-days" role="group" aria-label={t.days}>
              {DAYS.map((d) => (
                <label key={d} className={`simx-day${x.days.includes(d) ? ' is-on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={x.days.includes(d)}
                    onChange={(e) => setPeriod(k, { days: e.target.checked ? DAYS.filter((y) => y === d || x.days.includes(y)) : x.days.filter((y) => y !== d) })}
                  />
                  {dayName(lang, d)}
                </label>
              ))}
            </div>
            <div className="sim-times">
              {timeSelect(k, 'o', t.open)}
              {timeSelect(k, 'c', t.close)}
              {s.periods.length > 1 && (
                <button type="button" className="simx-remove" aria-label={`${t.period(k + 1)} ${t.removeType}`} onClick={() => s.setPeriods(s.periods.filter((_, i) => i !== k))}>
                  ×
                </button>
              )}
            </div>
            {s.periods.length > 1 && k === s.longestIndex && <p className="small simx-used">{t.usedPeriod}</p>}
          </div>
        ))}
      </div>
      {s.periods.length < MAX_PERIODS && (
        <button type="button" className="simx-add" onClick={() => s.setPeriods([...s.periods, { days: [], oh: '', om: '00', ch: '', cm: '00' }])}>
          {t.addPeriod}
        </button>
      )}
      {s.periods.length > 1 && !s.periods.every(periodDone) && <p className="small simx-warn">{t.periodIncomplete}</p>}
      <p className="small muted sim-note">{t.periodsHelp}</p>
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
                  min={1}
                  max={336}
                  value={ty.all ? '' : ty.h}
                  disabled={ty.all}
                  placeholder={ty.all ? '' : '1'}
                  onChange={(e) => {
                    // Part of an hour counts as the next whole hour (owner, 2026-12-06: 2.5 becomes 3)
                    const h = e.target.value === '' ? '' : String(Math.min(Math.max(Math.ceil(Number(e.target.value)) || 1, 1), 336));
                    setType(k, { pick: null, h });
                  }}
                />
                <span>{t.avgHours}</span>
              </span>
              <label className="simx-all">
                <input type="checkbox" checked={!!ty.all} onChange={(e) => setType(k, { pick: null, all: e.target.checked })} /> {t.wholeOpen}
              </label>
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
              {/* A number that cannot be used gets a message instead of an empty result (owner, 2026-12-06) */}
              {ty.n !== '' && !(Number.isInteger(Number(ty.n)) && Number(ty.n) >= 1 && Number(ty.n) <= 99999) && (
                <p className="small simx-warn" role="alert" style={{ flexBasis: '100%' }}>
                  {t.badCustomers}
                </p>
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
                        {(s.allValues ? s.steps : nearSteps(s.steps, r.cover, r.value)).map((v) => (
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
          {s.steps.length > nearSteps(s.steps).length && (
            <label className="check small simx-all">
              <input type="checkbox" checked={s.allValues} onChange={(e) => s.setAllValues(e.target.checked)} />
              <span>{t.showAll}</span>
            </label>
          )}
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
  const setValue = (i, j, v) => {
    s.setValues(s.values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    s.setConfirmed(false);
  };

  const pick = (i, j, text) => (
    <div className="form">
      <label htmlFor={`v_${i}_${j}`}>{text}</label>
      <select id={`v_${i}_${j}`} value={value(i, j)} onChange={(e) => setValue(i, j, e.target.value === FULL ? FULL : Number(e.target.value))}>
        {(s.allValues ? s.steps : nearSteps(s.steps, value(i, j), s.buttons[0]?.value)).map((v) => (
          <option key={v} value={v}>
            {label(v)}
          </option>
        ))}
        <option value={FULL}>{label(FULL)}</option>
      </select>
    </div>
  );

  return (
    <div className="sim-machines form">
      {/* The number 4 appears with step 3, once the simulator is filled in (owner, 2026-12-06: no 1, 2, 4) */}
      {s.filled && <p className="sim-step">{t.step4}</p>}
      {!s.filled ? (
        <p className="alert" style={{ margin: 0 }}>
          {t.needSim}
        </p>
      ) : (
        <>
          <div className="apply-row">
            <label htmlFor="count">{t.count}</label>
            <select id="count" value={count} onChange={(e) => { s.setCount(Number(e.target.value)); s.setConfirmed(false); }}>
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
                      onChange={(e) => { s.setSecond(second.map((x, k) => (k === i ? e.target.checked : x))); s.setConfirmed(false); }}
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
          {/* The price itself is on the machine card below the form; the word links to it (owner, 2026-12-06) */}
          {mode === 'order' && (
            <p className="small muted" style={{ margin: 0 }}>
              {t.orderTerms[0]}
              <a href="#machine-card">{t.orderTerms[1]}</a>
              {t.orderTerms[2]}
            </p>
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
      <input type="hidden" name="schedule" value={JSON.stringify(saved.periods || [])} />
      <input type="hidden" name="monthly_customers" value={saved.customers} />
      <input type="hidden" name="count" value={saved.count} />
      <input type="hidden" name="sim_types" value={JSON.stringify(saved.types || [])} />
      {saved.machines.map(([a, b], i) => (
        <span key={i}>
          <input type="hidden" name={`v_${i}_0`} value={a} />
          {b != null && <input type="hidden" name={`v_${i}_1`} value={b} />}
        </span>
      ))}
    </>
  );
}
