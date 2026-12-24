'use client';

// Partner application, validation value and monthly estimate (owner, 2026-12-02):
// the simulator sits in the billing card next to the text (simulator left, text right) and the
// application form further down reads the same entries, so the shop types them once.
// Validation values follow the parking fee hour by hour from opening (owner, 2026-12-02).
import { Fragment, createContext, useContext, useEffect, useState } from 'react';
import { stayFee, parseTime, windowFee } from '@/lib/partner-rate';
import { FREE_MINUTES } from '@/lib/fees';
import { valueChoices, hotelStays, labelHours, FULL, MAX_MACHINES } from '@/lib/value-items';
import { parsePaperQty } from '@/lib/paper-order';
import { SITE } from '@/lib/site';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';
import { DAYS, longestPeriod, cleanSchedule, periodMinutes, dayName } from '@/lib/schedule';
import { markDate } from '@/lib/mark-date';
import ChoiceChips from '@/components/ChoiceChips';

const HOURS = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
const MINUTES = Array.from({ length: 12 }, (_, k) => String(k * 5).padStart(2, '0'));
// Two buttons on each machine
const MAX_TYPES = 10;
const nowrap = { whiteSpace: 'nowrap' };
// A customer type (owner, 2026-12-06): the visit is a whole number of hours from 1 hour, or the whole
// opening time (`all`). Partial hours are not offered, so the values stay on the hourly fee steps.
// A new pattern starts at 1 hour, the minimum visit (owner, 2026-12-06); a grey "1" hint looked filled in but was empty
const newType = () => ({ h: '1', m: '0', n: '', pick: null, all: false, basis: 'time', buy: '' });
// How a visit pattern's discount is set (owner, 2026-12-15): `time` covers the fee of the visit (as before);
// `fixed` covers a set amount whatever the time, with an optional purchase condition (`buy`, yen or more),
// e.g. 1 hour off for purchases of 1,000円 or more. The QR machine still gives one fixed value per button.
const BASES = ['time', 'fixed'];
const cleanBuy = (v) => (/^\d{1,7}$/.test(String(v ?? '')) && Number(v) > 0 ? String(Number(v)) : '');

// The value lists show the values near the one in use; the others appear with the 「すべて表示」 tick
// (owner, 2026-12-06: a 1-hour visit listed 129 values, up to 14 days). `keep` values always stay listed.
const NEAR_EXTRA = 3;

// 「1. 営業時間」 in the hint under the simulator jumps up to the first time still empty (owner, 2026-12-15)
function linkHours(text) {
  return text.split(/([「“][^」”]+[」”])/).map((x, i) =>
    i % 2 ? (
      <a
        key={i}
        href="#sim-hours"
        onClick={(e) => {
          const menus = [...document.querySelectorAll('#sim-hours select')];
          const first = menus.find((m) => !m.value) || menus[0];
          if (!first) return;
          e.preventDefault();
          first.focus();
        }}
      >
        {x}
      </a>
    ) : (
      x
    )
  );
}

export function nearSteps(steps, ...keep) {
  const nums = keep.filter((v) => typeof v === 'number' && v > 0);
  const top = Math.max(steps[0] ?? 0, ...nums.filter((v) => steps.includes(v)));
  const i = steps.findIndex((v) => v >= top);
  return steps.filter((v, k) => k <= i + NEAR_EXTRA || nums.includes(v));
}

const Sim = createContext(null);
// The QR ticket sample the application form puts in step 2, under the machines (owner, 2026-12-16): the form
// holds its state, step 2 is built by the page, so the form hands it down here
export const TicketSlot = createContext(null);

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
// `autoSave` (application page, owner 2026-12-07): no save button; the entries count as saved as soon as they
// are complete. `shop` holds the shop details typed further down the form, for the drawing.
export function SimProvider({ children, initial, persist, withCategory = false, autoSave = false, admin = false, extraValues = [] }) {
  const [shop, setShop] = useState({});
  // The shop's business type, asked first on the application so the drawing can match it (owner, 2026-12-07)
  const [category, setCategory] = useState(initial?.category || '');
  const canSave = !withCategory || Boolean(category);
  // 全額無料 is offered to hotels only (owner, 2026-12-22)
  const hotel = category === 'hotel';
  // The business line and the customers' name on the map sign card, picked under the 業種 (owner, 2026-12-22)
  const [kind, setKind] = useState(initial?.kind || '');
  const [who, setWho] = useState(initial?.who || '');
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
  // Closed days the day rows cannot say (元日, 毎月第3水曜日), as text (owner, 2026-12-07)
  const [closedNote, setClosedNote] = useState(typeof initial?.closedNote === 'string' ? initial.closedNote : '');
  const [types, setTypes] = useState(() => {
    const list = (Array.isArray(initial?.types) ? initial.types : [])
      .filter((ty) => ty && /^\d{1,3}$/.test(String(ty.h)) && /^\d{1,5}$/.test(String(ty.n)))
      .slice(0, MAX_TYPES)
      // Types saved before whole hours (with minutes) are rounded up to the next hour
      .map((ty) => ({ h: String(Math.max(Number(ty.h) + (Number(ty.m) > 0 ? 1 : 0), 1)), m: '0', n: String(ty.n), pick: ty.pick === FULL || Number.isInteger(ty.pick) ? ty.pick : null, all: ty.all === true, basis: ty.basis === 'fixed' ? 'fixed' : 'time', buy: cleanBuy(ty.buy) }));
    return list.length ? list : [newType()];
  });
  const [allValues, setAllValues] = useState(false);
  const open = time.oh ? `${time.oh}:${time.om}` : '';
  const close = time.ch ? `${time.ch}:${time.cm}` : '';
  const total = windowFee(open, close);
  // Values follow the real fee hour by hour from opening (owner, 2026-12-02), up to the fee from opening to closing
  // for shops; hotels get only their stays, Suzue's correction any amount (owner, 2026-12-24)
  const steps = valueChoices(open, close, { admin, hotel, extra: extraValues });
  const stays = hotel ? hotelStays(open, close) : [];
  const ready = steps.length > 0;
  const max = ready ? steps[steps.length - 1] : 0;
  const start = parseTime(open);
  const windowMin = ready ? (parseTime(close) - start + 1440) % 1440 || 1440 : 0;
  const rows = types.map((ty) => {
    // A fixed amount: no visit time and no ★ suggestion (owner, 2026-12-16); the value starts at the smallest
    // one (1 hour) so the pattern is complete, 全額無料 is not offered
    if (ty.basis === 'fixed') {
      const n = Number(ty.n);
      const suggested = null;
      const value = ty.pick != null && ty.pick !== FULL && steps.includes(ty.pick) ? ty.pick : ready ? steps[0] : 0;
      const done = ready && Number.isInteger(n) && n >= 1 && n <= 99999;
      return { ...ty, fixed: true, minutes: 0, count: n, cost: value, cover: value, free: false, suggested, value, per: value, over: false, done, total: done ? n * value : 0 };
    }
    const minutes = ty.all ? windowMin : ty.h === '' ? 0 : Number(ty.h) * 60;
    const n = Number(ty.n);
    // A visit inside the free time costs nothing, so it needs no button
    const free = minutes > 0 && minutes <= FREE_MINUTES;
    const cost = ready && minutes > 0 && !free ? stayFee(start, minutes) : 0;
    // 全額無料 when the visit costs more than 8,400円 (owner, 2026-12-02); never more than the fee from
    // opening to closing (owner, 2026-12-02)
    const cover = cost > 0 ? steps.find((v) => v >= cost) ?? max : 0;
    const capped = cost > 0 ? [...steps].reverse().find((v) => v <= Math.min(cover, total)) ?? cover : 0;
    // A hotel gets the smallest of its 1泊〜4週間 that covers the stay, else 全額無料 (owner, 2026-12-24)
    const suggested = hotel ? stays.find((x) => x.value >= cost)?.value ?? FULL : capped;
    const value = (ty.pick === FULL && hotel) || (ty.pick != null && ty.pick !== FULL && steps.includes(ty.pick)) ? ty.pick : suggested;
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
  // The buttons as the QR ticket samples show them (owner, 2026-12-17): a pattern counts as soon as its discount
  // is set (visit time, or a fixed amount), without waiting for the number of customers
  const ticketButtons = [];
  rows.forEach((r, k) => {
    if (!(r.fixed ? ready : r.cost > 0)) return;
    const b = ticketButtons.find((x) => x.value === r.value);
    if (b) b.types.push(k);
    else ticketButtons.push({ value: r.value, types: [k] });
  });
  const needed = Math.max(Math.ceil(buttons.length / 2), 1);
  const customers = filled ? String(rows.reduce((a, r) => a + r.count, 0)) : '';
  const estimate = filled ? rows.reduce((a, r) => a + r.total, 0) : null;

  // Machines and buttons (step 4), kept here so the saved settings can include them
  // `initial.machines` ([[400, 'full'], …], owner 2026-12-09) fills the machines of an application that is
  // corrected by Suzue or re-submitted by the shop; those settings were confirmed when they were sent
  const initMachines = Array.isArray(initial?.machines) ? initial.machines.filter(Array.isArray).slice(0, MAX_MACHINES) : [];
  const [extra, setExtra] = useState(initMachines.length || 1);
  // Extra machines, or buttons without a customer type, must be confirmed before saving (owner, 2026-12-06)
  const [confirmed, setConfirmed] = useState(initMachines.length > 0);
  // No 1–5 limit (owner, 2026-12-10): at least the machines the visit patterns need
  const count = Math.min(Math.max(extra, needed), MAX_MACHINES);
  const [values, setValues] = useState(() => Array.from({ length: MAX_MACHINES }, (_, i) => [initMachines[i]?.[0] ?? null, initMachines[i]?.[1] ?? null]));
  const [second, setSecond] = useState(() => Array.from({ length: MAX_MACHINES }, (_, i) => initMachines[i]?.[1] != null));
  // Paper roll sets ordered with the machines (owner, 2026-12-10): a quantity per set, each starting at 0
  const [paper, setPaper] = useState(() => (parsePaperQty(initial?.paper) || [0, 0]));
  const first = buttons[0]?.value ?? 0;
  const clamp = (v) => ((v === FULL && hotel) || (v != null && v !== FULL && steps.includes(v)) ? v : first);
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
        closedNote: closedNote.trim(),
        customers,
        count,
        machines: Array.from({ length: count }, (_, i) => [machineValue(i, 0), hasSecond(i) ? machineValue(i, 1) : null]),
        types: rows.map((r) => ({ h: r.all || r.fixed ? '1' : r.h, m: '0', n: String(r.count), pick: r.pick, all: !r.fixed && !!r.all, basis: r.fixed ? 'fixed' : 'time', buy: r.fixed ? cleanBuy(r.buy) : '' })),
        // The purchase condition of each button for the map sign card (owner, 2026-12-16): [value, yen], only
        // when every pattern on that button asks for one (the lowest); a button any customer gets has none
        buys: buttons.flatMap((b) => {
          const yen = b.types.map((k) => (rows[k].fixed ? Number(cleanBuy(rows[k].buy)) || 0 : 0));
          return yen.every((y) => y > 0) ? [[b.value, Math.min(...yen)]] : [];
        }),
        // Buttons that pay the whole fee (owner, 2026-12-22): 全額無料, or a pattern of 営業時間のすべて whose value
        // covers the fee from opening to closing. The map sign card prints 駐車料金無料 only for these.
        frees: buttons.filter((b) => b.value === FULL || b.types.some((k) => rows[k].all && !rows[k].fixed && b.value >= rows[k].cost)).map((b) => b.value),
      }
    : null;
  // ご利用内容 is saved with a button and can be changed and saved again at any time (owner, 2026-12-04);
  // the application sends the saved settings.
  const [savedByButton, setSaved] = useState(null);
  const own = Array.from({ length: count }, (_, i) => [0, 1].some((j) => !bound(i, j) && (j === 0 || second[i]))).some(Boolean);
  const needConfirm = filled && own;
  const save = () => current && canSave && (!needConfirm || confirmed) && setSaved(current);
  const saved = autoSave ? (current && canSave && (!needConfirm || confirmed) ? current : null) : savedByButton;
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
        if (typeof v.closedNote === 'string') setClosedNote(v.closedNote);
        if (Array.isArray(v.types) && v.types.length) setTypes(v.types);
        if (Number.isInteger(v.extra)) setExtra(v.extra);
        if (Array.isArray(v.values)) setValues(v.values);
        if (Array.isArray(v.second)) setSecond(v.second);
        if (v.confirmed) setConfirmed(true);
        if (typeof v.category === 'string') setCategory(v.category);
        if (typeof v.kind === 'string') setKind(v.kind);
        if (typeof v.who === 'string') setWho(v.who);
        if (v.saved) setSaved(v.saved);
        if (Array.isArray(v.paper) && v.paper.length === 2) setPaper(v.paper);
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
      window.sessionStorage.setItem(persist, JSON.stringify({ periods, closedNote, types, extra, values, second, confirmed, saved, category, kind, who, paper }));
    } catch {
      // Storage full or blocked: the form still works
    }
  }, [persist, restored, periods, closedNote, types, extra, values, second, confirmed, saved, category, kind, who, paper]);
  // A hotel has one check-in to checkout range for every day (owner, 2026-12-24): hours typed before the 業種 was
  // set to 宿泊 become that range (the longest one), with no closed days
  useEffect(() => {
    if (!hotel) return;
    const one = periods.length === 1 && DAYS.every((d) => periods[0].days.includes(d));
    if (!one) setPeriods([{ ...(periods[longestIndex] || periods[0]), days: [...DAYS] }]);
    if (closedNote) setClosedNote('');
  }, [hotel, periods, longestIndex, closedNote]);
  const forget = () => {
    try {
      if (persist) window.sessionStorage.removeItem(persist);
    } catch {
      // nothing to forget
    }
  };
  return (
    <Sim.Provider value={{ shop, setShop, closedNote, setClosedNote, category, setCategory, hotel, kind, setKind, who, setWho, canSave, time, periods, setPeriods, schedule, longestIndex, types, setTypes, rows, buttons, buttonOf, ticketButtons, needed, windowMin, needConfirm, confirmed, setConfirmed, allValues, setAllValues, forget, open, close, total, steps, max, ready, estimate, count, setCount: setExtra, values, setValues, second, setSecond, bound, hasSecond, machineValue, filled, current, saved, save, dirty, paper, setPaper }}>
      {children}
    </Sim.Provider>
  );
}

export const useSim = () => useContext(Sim);

/** 「400円（1時間）」, 「800円（2時間）」, then the amount alone (「1,200円」) (owner, 2026-12-24);
 * a hotel's stays read 「1泊（3,000円）」 or 「1週間（13,800円）」 (owner, 2026-12-24). */
function useValueLabel(lang) {
  const yen = useYen(lang);
  const t = applyValuesText(lang);
  const s = useSim();
  const stays = s.hotel ? hotelStays(s.open, s.close) : [];
  return (v) => {
    if (v === FULL) return t.full;
    const stay = stays.find((x) => x.value === v);
    return stay ? t.stayValue(stay.nights, yen(v)) : t.amountValue(yen(v), labelHours(s.open, v));
  };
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

// `apply` (application page): no simulator title, 来店パターン names, and the monthly maximum moves to the estimate
// at the end of the form (owner, 2026-12-07)
export function Simulator({ lang = 'ja', machines = true, apply = false, chips = false }) {
  const t = applyValuesText(lang, apply ? 'apply' : undefined);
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
  // Day rows from the periods and back: a period is one time range with the days it applies to
  const blankRange = () => ({ oh: '', om: '00', ch: '', cm: '00' });
  const dayRows = DAYS.map((d) => ({ day: d, ranges: s.periods.filter((x) => x.days.includes(d)).map(({ oh, om, ch, cm }) => ({ oh, om, ch, cm })) }));
  const toPeriods = (rows) => {
    const out = [];
    for (const row of rows)
      for (const r of row.ranges) {
        const key = `${r.oh}:${r.om}-${r.ch}:${r.cm}`;
        let p = out.find((x) => x.key === key);
        if (!p) out.push((p = { key, days: [], ...r }));
        p.days.push(row.day);
      }
    return out.map(({ key, ...p }) => p);
  };
  const setRow = (k, ranges) => s.setPeriods(toPeriods(dayRows.map((row, i) => (i === k ? { ...row, ranges } : row))));
  const setRange = (k, j, patch) => setRow(k, dayRows[k].ranges.map((r, i) => (i === j ? { ...r, ...patch } : r)));
  const firstOpen = dayRows.findIndex((r) => r.ranges.length > 0);
  // To the open days only: a day marked closed stays closed
  const copyToAll = () => s.setPeriods(toPeriods(dayRows.map((row) => (row.ranges.length ? { ...row, ranges: dayRows[firstOpen].ranges.map((r) => ({ ...r })) } : row))));
  const longestRange = s.periods[s.longestIndex];
  const isUsed = (r) => Boolean(longestRange) && dayRows.some((x) => x.ranges.length > 1) && ['oh', 'om', 'ch', 'cm'].every((f) => r[f] === longestRange[f]);
  const rangeSelect = (k, j, prefix, legend) => (
    <span className="hrs-time">
      <select aria-label={`${legend} ${t.hour}`} value={dayRows[k].ranges[j][`${prefix}h`]} onChange={(e) => setRange(k, j, { [`${prefix}h`]: e.target.value })}>
        <option value="">--</option>
        {HOURS.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
      :
      <select aria-label={`${legend} ${t.minute}`} value={dayRows[k].ranges[j][`${prefix}m`]} onChange={(e) => setRange(k, j, { [`${prefix}m`]: e.target.value })}>
        {MINUTES.map((m) => (
          <option key={m} value={m}>
            {m}
          </option>
        ))}
      </select>
    </span>
  );
  // Each time menu is named with its day (and 2 for the second time of a split day), so a screen reader
  // tells the 32 menus apart (audit, 2026-12-16)
  const rowName = (row, j) => `${row.day === 'hol' ? t.holidayRow : dayName(lang, row.day)}${j > 0 ? ' 2' : ''}`;
  const periodDone = (x) => x.days.length > 0 && periodMinutes({ open: x.oh ? `${x.oh}:${x.om}` : '', close: x.ch ? `${x.ch}:${x.cm}` : '' }) > 0;
  // A hotel types its check-in and checkout instead of opening hours (owner, 2026-12-24): one time range for
  // every day, which the stays are calculated from and the map sign card shows
  const setStay = (patch) => s.setPeriods([{ ...(s.periods[s.longestIndex] || s.periods[0]), ...patch, days: [...DAYS] }]);
  const stayValue = (f) => (s.periods[s.longestIndex] || s.periods[0])?.[f] ?? '';
  const staySelect = (prefix, legend) => (
    <fieldset className="sim-time">
      <legend>{legend}</legend>
      <span>
        <select aria-label={`${legend} ${t.hour}`} value={stayValue(`${prefix}h`)} onChange={(e) => setStay({ [`${prefix}h`]: e.target.value })}>
          <option value="">--</option>
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span>:</span>
        <select aria-label={`${legend} ${t.minute}`} value={stayValue(`${prefix}m`)} onChange={(e) => setStay({ [`${prefix}m`]: e.target.value })}>
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </span>
    </fieldset>
  );


  return (
    <div className="sim" id="simulator">
      {!apply && <p className="sim-title">{t.simTitle}</p>}

      <p className="sim-step">{s.hotel ? t.step1Hotel : t.step1}</p>
      {s.hotel ? (
        <div className="hrs-stay" id="sim-hours">
          {staySelect('o', t.checkIn)}
          {staySelect('c', t.checkOut)}
        </div>
      ) : (
      <>
      {/* One row per day (owner's reference, 2026-12-07): open or closed, opening and closing time, and a
          second time on the same day for a lunch break. Stored as periods, so the calculation is unchanged.
          Each row has a visible 定休日 box; pressing the day's name does the same. */}
      <div className="hrs-rows" id="sim-hours">
        {dayRows.map((row, k) => (
          <Fragment key={row.day}>
          <div className={`hrs-row${row.ranges.length ? '' : ' is-closed'}`}>
            <label className={`simx-day hrs-day${row.ranges.length ? ' is-on' : ''}`} htmlFor={`closed-${row.day}`}>
              {row.day === 'hol' ? t.holidayRow : dayName(lang, row.day)}
            </label>
            <span className="hrs-times">
            {row.ranges.map((r, j) => (
              <span key={j} className={`hrs-range${isUsed(r) ? ' is-used' : ''}`}>
                {j > 0 && <span className="hrs-and" aria-hidden="true">／</span>}
                {rangeSelect(k, j, 'o', `${rowName(row, j)} ${t.open}`)}
                <span aria-hidden="true">〜</span>
                {rangeSelect(k, j, 'c', `${rowName(row, j)} ${t.close}`)}
                {j > 0 && (
                  <button type="button" className="hrs-x" aria-label={t.removeSplit} onClick={() => setRow(k, row.ranges.slice(0, 1))}>
                    ×
                  </button>
                )}
              </span>
            ))}
            {row.ranges.length === 1 && (
              <button type="button" className="hrs-split" onClick={() => setRow(k, [...row.ranges, blankRange()])}>
                {t.split}
              </button>
            )}
            <label className="hrs-closed">
              <input id={`closed-${row.day}`} type="checkbox" checked={row.ranges.length === 0} onChange={(e) => setRow(k, e.target.checked ? [] : [blankRange()])} />
              {t.closedDay}
            </label>
            </span>
          </div>
          {/* Right under the first open day, where the shop is when it needs it (owner, 2026-12-10) */}
          {k === firstOpen && (
            <button type="button" className="simx-add hrs-copy" onClick={copyToAll}>
              {t.copyAll(row.day === 'hol' ? t.holidayRow : dayName(lang, row.day))}
            </button>
          )}
          </Fragment>
        ))}
      </div>
      <label className="hrs-other">
        <span>{t.otherClosed}</span>
        <input maxLength={100} placeholder={t.otherClosedPh} value={s.closedNote} onChange={(e) => s.setClosedNote(e.target.value)} />
      </label>
      {dayRows.some((r) => r.ranges.length > 1) && longestRange && <p className="small simx-used">{t.usedRange}</p>}
      {/* Only once a time has been chosen somewhere, not on the empty form */}
      {s.periods.some(periodDone) && !s.periods.every(periodDone) && <p className="small simx-warn">{t.periodIncomplete}</p>}
      <p className="small muted sim-note">{t.overnight}</p>
      </>
      )}

      <p className="sim-step">{t.step2}</p>
      <p className="small muted sim-note">{t.typesHelp}</p>
      {/* Visits of any length: one pattern of 営業時間のすべて (owner, 2026-12-22) */}
      {/* Not for a hotel: it speaks of a shop's opening hours (owner, 2026-12-24) */}
      {!s.hotel && <p className="small muted sim-note">{t.typesWhole}</p>}
      {/* Before the first use of the word; it was only explained below step 6. A hotel reads 「ホテル」 (owner, 2026-12-24) */}
      {apply && <p className="small muted sim-note">{s.hotel ? t.valueHelpHotel : t.valueHelp}</p>}
      {/* Advice for every shop: when more than one ticket helps (owner, 2026-12-24) */}
      {apply && <p className="small muted sim-note">{t.ticketAdvice}</p>}
      {/* One row for each type of customer (owner, 2026-12-05): time at the shop and customers a month */}
      <div className="simx-types">
        {s.types.map((ty, k) => {
          const name = t.type(k + 1);
          const fixed = ty.basis === 'fixed';
          return (
            <div key={k} className="simx-type" role="group" aria-label={name}>
              <span className="simx-tag">{name}</span>
              {/* 負担のしかた on the tag's line, right of it (owner, 2026-12-17) */}
              {chips && (
                <span className="simx-label simx-basis-label" id={`basis-${k}`}>
                  {t.basis}
                </span>
              )}
              {/* Time-based or a fixed amount (owner, 2026-12-15); orange = choosing */}
              {chips ? (
                <div className="simx-field simx-pick simx-basis">
                  <ChoiceChips name={`basis_${k}`} labelledBy={`basis-${k}`} value={fixed ? 'fixed' : 'time'} onChange={(v) => setType(k, { basis: v, pick: null })} options={BASES.map((v) => ({ value: v, label: v === 'fixed' ? t.basisFixed : t.basisTime }))} />
                </div>
              ) : (
                <label className="simx-field simx-basis">
                  <span className="simx-label">{t.basis}</span>
                  <select value={fixed ? 'fixed' : 'time'} onChange={(e) => setType(k, { basis: e.target.value, pick: null })}>
                    {BASES.map((v) => (
                      <option key={v} value={v}>
                        {v === 'fixed' ? t.basisFixed : t.basisTime}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {fixed && <p className="small muted sim-note simx-basis-note">{t.fixedHint}</p>}
              {fixed ? (
                <span className="simx-field simx-buy">
                  <span className="simx-label">{t.buy}</span>
                  <input aria-label={`${name} ${t.buy}`} type="number" inputMode="numeric" min={1} max={9999999} value={ty.buy || ''} onChange={(e) => setType(k, { buy: e.target.value === '' ? '' : String(Math.max(Math.floor(Math.abs(Number(e.target.value))) || 0, 0)).slice(0, 7) })} />
                  <span style={nowrap}>{t.buyUnit}</span>
                </span>
              ) : (
              <>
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
              </>
              )}
              <span className="simx-field">
                <span className="simx-label">{fixed ? t.customersFixed : t.customersShort}</span>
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
              {/* The result sits in the type's own card (owner, 2026-12-07): the separate result card, the fee
                  sentence and the fee bar repeated the inputs and the value, so they are gone */}
              {s.filled && s.rows[k] && (() => {
                const r = s.rows[k];
                return (
                  <div className="simx-type-res">
                    {r.free ? <p className="small sim-note simx-warn">{t.freeVisit(FREE_MINUTES)}</p> : (
                      <div className="simx-res-line">
                        {(() => {
                          const head = (
                            <>
                              {t.button((s.buttonOf(k) % 2) + 1)}
                              {s.needed > 1 ? (lang === 'en' ? ' (' : '（') + t.machine.replace('{n}', Math.floor(s.buttonOf(k) / 2) + 1) + (lang === 'en' ? ')' : '）') : ''}
                              {/* 「ボタン1：認証金額」 (owner, 2026-12-15) */}
                              {lang === 'en' ? `: ${t.buttonValue}` : `：${t.buttonValue}`}
                            </>
                          );
                          const opts = [...(s.allValues || (s.hotel && !r.fixed) ? s.steps : nearSteps(s.steps, r.cover, r.value)), ...(r.fixed || !s.hotel ? [] : [FULL])];
                          const pickValue = (v) => setType(k, { pick: v === FULL ? FULL : Number(v) });
                          // Application page: every value shown as a button, the star on the suggested one
                          // (owner, 2026-12-15); the separate 「★ おすすめ」 beside the button name would repeat it
                          if (chips)
                            return (
                              <div className="simx-field simx-pick">
                                <span className="simx-label" id={`pick-${k}`}>{head}</span>
                                <ChoiceChips name={`pick_${k}`} labelledBy={`pick-${k}`} value={r.value} onChange={pickValue} starLabel={t.suggestedBadge} options={opts.map((v) => ({ value: v, label: label(v), star: v === r.suggested }))} />
                              </div>
                            );
                          return (
                            <label className="simx-field">
                              <span className="simx-label">
                                {head}
                                {r.value === r.suggested && <em className="simx-star">★ {t.suggestedBadge}</em>}
                              </span>
                              <select aria-label={`${name} ${t.valueIs}`} value={r.value} onChange={(e) => pickValue(e.target.value)}>
                                {opts.map((v) => (
                                  <option key={v} value={v}>
                                    {v === r.suggested ? '★ ' : ''}
                                    {label(v)}
                                  </option>
                                ))}
                              </select>
                            </label>
                          );
                        })()}
                        <span className="num simx-calc">
                          {/* Breaks only before × and =, never inside an amount */}
                          {t.estCalc(r.count.toLocaleString('ja-JP'), yen(r.per), yen(r.total)).split(/ (?=[×=])/).map((x, n) => [n ? ' ' : '', <span key={n} className="nowrap">{x}</span>])}
                        </span>
                      </div>
                    )}
                    {/* Warnings, never blocking (owner, 2026-12-06) */}
                    {!r.free && !s.hotel && r.minutes > s.windowMin && <p className="small sim-note simx-warn">{t.longVisit}</p>}
                    {!r.free && r.per < r.cost && <p className="small sim-note simx-warn">{t.underNote(yen(r.cost - r.per))}</p>}
                    {r.over && <p className="small sim-note simx-warn">{t.overSuggested}</p>}
                    {/* QR tickets are valid only on the day printed (owner, 2026-12-24) */}
                    {s.hotel && !r.free && hotelStays(s.open, s.close).some((x) => x.value === r.value) && <p className="small sim-note">{t.hotelCheckout}</p>}
                    {r.value === FULL && (
                      <>
                        <p className="small sim-note">{t.fullHotel}</p>
                        <p className="small sim-note simx-warn">{t.fullNote}</p>
                      </>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })}
      </div>
      {/* Under the last 来店パターン, above 追加 (owner, 2026-12-16); the cart's box keeps only machine and rolls */}
      {apply && s.filled && (
        <div className="apply-est apply-est-visits" role="status" aria-live="polite">
          <MonthlyEstimate lang={lang} />
        </div>
      )}
      {s.types.length < MAX_TYPES && (
        <button type="button" className="simx-add" onClick={() => s.setTypes([...s.types, newType()])}>
          ＋ {t.addType}
        </button>
      )}

      {/* No instruction here: steps 1 and 2 already ask for the entries (owner, 2026-12-02) */}
      {!s.filled && s.ready && s.rows.every((r) => r.done && r.free) && <p className="small sim-note simx-warn">{t.freeVisit(FREE_MINUTES)}</p>}
      {s.filled && (
        <>
          {/* Step 3 is drawn by the machine animations beside the simulator on /partners (owner, 2026-12-07);
              the portal settings change has no animation and keeps it */}
          {machines && (
            <>
              <p className="sim-step">{t.step3}</p>
              <div className="simx-machines">
                {Array.from({ length: s.needed }, (_, i) => (
                  <MachineDiagram key={i} index={i} lang={lang} />
                ))}
              </div>
            </>
          )}
          {s.buttons.length === 1 && <p className="small sim-note">{t.oneButton}</p>}

          {s.steps.length > nearSteps(s.steps).length && (
            <label className="check small simx-all">
              <input type="checkbox" checked={s.allValues} onChange={(e) => s.setAllValues(e.target.checked)} />
              <span>{t.showAll}</span>
            </label>
          )}
          {!apply && (
            <div className="sim-result" role="status" aria-live="polite">
              <p className="sim-result-label">{t.estTitle(s.rows.reduce((a, r) => a + r.count, 0).toLocaleString('ja-JP'))}</p>
              <p className="sim-result-value num">{t.estAvg(yen(s.estimate))}</p>
              <p className="small sim-note">{t.maxNote}</p>
            </div>
          )}
        </>
      )}
      <p className="small muted sim-note">{markDate(t.rate)}</p>
    </div>
  );
}

/**
 * Step 1 ご利用内容, under the simulator (owner, 2026-12-04): machines and buttons, then the save
 * button. These fields have no names; the application form sends the saved settings (SavedFields).
 */
// `mode="change"` (settings change in the portal): no order preview and no first-order conditions.
// `apply`: the application page, where the entries need no save button (owner, 2026-12-07)
function Qty({ value, min, onChange, label, t }) {
  return (
    <div className="qty" role="group" aria-label={label}>
      <button type="button" className="qty-btn" onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={t.cart.less}>
        −
      </button>
      <output className="qty-n num" aria-live="polite">{value}</output>
      <button type="button" className="qty-btn" onClick={() => onChange(value + 1)} aria-label={t.cart.more}>
        +
      </button>
    </div>
  );
}

// Product photos from Amano's online shop (owner, 2026-12-10), one per roll set
const ROLL_PICS = ['/images/sp7-10.jpg', '/images/sp7-60.jpg'];

function Cart({ lang, withPaper }) {
  const t = applyValuesText(lang, 'apply');
  const c = getContent(lang);
  const v = c.validator;
  const s = useSim();
  const rows = [
    { key: 'machine', pic: <img className="cart-photo" src="/images/qr-validator-cut.png" alt="" width={212} height={193} />, name: t.cart.machine, price: c.yen(SITE.validatorPrice), value: s.count, min: s.needed, set: (n) => { s.setCount(Math.min(n, MAX_MACHINES)); s.setConfirmed(false); } },
    ...(withPaper
      ? v.paper.items.map((x, i) => ({ key: `paper${i}`, pic: <img className="cart-photo" src={ROLL_PICS[i]} alt="" width={192} height={192} />, name: `${t.paperLabel} ${x.name}`, price: x.price, value: s.paper[i], min: 0, set: (n) => s.setPaper(s.paper.map((q, k) => (k === i ? Math.max(0, Math.min(n, 999)) : q))) }))
      : []),
  ];
  const noPaper = withPaper && !s.paper.some((q) => q > 0);
  return (
    <div className="cart">
      <ul className="cart-rows">
        {rows.map((r) => (
          <li key={r.key} className="cart-row">
            {r.pic}
            <div className="supply-info">
              <span className="supply-name">{r.name}</span>
              <span className="supply-price nowrap">
                <strong className="num">{r.price}</strong> <span className="small">{v.priceNote}</span>
              </span>
            </div>
            <Qty value={r.value} min={r.min} onChange={r.set} label={r.name} t={t} />
          </li>
        ))}
      </ul>
      {withPaper && (
        <>
          <p className="small muted" style={{ margin: '8px 0 0' }}>{v.paper.text}</p>
          {/* At least one set of either kind (owner, 2026-12-10); sent as "10-roll sets,60-roll sets" */}
          <input type="hidden" name="paper_roll" value={noPaper ? '' : s.paper.join(',')} />
          {noPaper && <p className="small simx-warn" style={{ margin: '6px 0 0' }}>{t.cart.needPaper}</p>}
        </>
      )}
    </div>
  );
}

// Monthly estimate from the visits the shop entered (owner, 2026-12-16): under the last 来店パターン on
// /partners, and in the review window; the amount never breaks, 月額の目安 stays one word
function MonthlyEstimate({ lang }) {
  const c = getContent(lang);
  const v = applyValuesText(lang, 'apply');
  const s = useSim();
  const yen = (n) => c.yen(n.toLocaleString('ja-JP'));
  return (
    <>
      <p className="apply-est-month num">
        {v.est.estimate(s.rows.reduce((a, r) => a + r.count, 0).toLocaleString('ja-JP')).map((x) => (lang === 'en' ? x : <span key={x} className="nowrap">{x}</span>))}
        {lang === 'en' ? ': ' : ' '}
        <span className="nowrap">{yen(s.estimate)}</span>
      </p>
      {/* The billing rule and its example stand out next to the estimate (owner, 2026-12-17) */}
      {v.est.bill && (
        <div className="apply-est-bill">
          <p className="apply-est-bill-rule">{v.est.bill}</p>
          <p className="apply-est-bill-ex">{v.est.example}</p>
        </div>
      )}
      <p className="small muted" style={{ margin: 0 }}>
        {v.est.note}{lang === 'en' ? ' ' : ''}{v.est.tax}
      </p>
    </>
  );
}

// Review window (owner, 2026-12-16): each 来店パターン with its button value, and the purchase condition in
// front when the pattern has one (「税込1,000円以上お買い上げで 1時間（400円）」); a visit inside the free time
// has no button and is left out
export function PatternValues({ lang }) {
  const t = applyValuesText(lang, 'apply');
  const label = useValueLabel(lang);
  const s = useSim();
  const rows = s.rows.map((r, k) => ({ r, k })).filter(({ r }) => !r.free);
  if (!rows.length) return null;
  return (
    <dl className="apply-confirm-who apply-confirm-values">
      {rows.map(({ r, k }) => (
        <Fragment key={k}>
          <dt>{t.type(k + 1)}</dt>
          <dd>
            {r.fixed && r.buy ? t.buyCond(r.buy) : ''}
            <span className="nowrap">{label(r.value)}</span>
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

// 概算見積もり (owner, 2026-12-07; under the cart since 2026-12-10, so − / + show the totals right below):
// what is paid once to Amano (machines and the paper roll sets in the cart) and the monthly estimate
export function Estimate({ lang, monthly = true }) {
  const c = getContent(lang);
  const v = applyValuesText(lang, 'apply');
  const s = useSim();
  const yen = (n) => c.yen(n.toLocaleString('ja-JP'));
  const n = s.count;
  const machine = Number(SITE.validatorPrice.replace(/\D/g, ''));
  const papers = c.validator.paper.items.map((x, i) => ({ name: x.name, qty: s.paper[i], yen: Number(x.price.replace(/\D/g, '')) * s.paper[i] })).filter((x) => x.qty > 0);
  const paperYen = papers.reduce((a, x) => a + x.yen, 0);
  // The quantity (× 2, × 2台) never breaks from its ×
  const qty = (text) => {
    const m = text.match(/^(.*?)(×\s*\S+)$/);
    return m ? <>{m[1]}<span className="nowrap">{m[2]}</span></> : text;
  };
  return (
    <div className="apply-est" role="status" aria-live="polite">
      <h3>{v.est.title}</h3>
      <p className="apply-est-head">{v.est.once}</p>
      <dl>
        <dt>{qty(v.est.machines(n))}</dt>
        <dd className="num nowrap">{yen(machine * n)}</dd>
        {papers.length ? (
          papers.map((x) => (
            <div key={x.name} style={{ display: 'contents' }}>
              <dt>{qty(v.est.paper(x.name, x.qty))}</dt>
              <dd className="num nowrap">{yen(x.yen)}</dd>
            </div>
          ))
        ) : (
          <>
            <dt>{v.est.paperNone}</dt>
            <dd className="num nowrap">—</dd>
          </>
        )}
        <dt className="apply-est-sum">{v.est.onceTotal}</dt>
        <dd className="apply-est-sum num nowrap">{papers.length ? yen(machine * n + paperYen) : '—'}</dd>
      </dl>
      {monthly && <MonthlyEstimate lang={lang} />}
    </div>
  );
}

export function MachineFields({ lang = 'ja', mode = 'order', apply = false, estimate = false, chips = false }) {
  const t = applyValuesText(lang, apply ? 'apply' : undefined);
  const yen = useYen(lang);
  const label = useValueLabel(lang);
  const s = useSim();
  const { count, second, machineValue: value } = s;
  const ticket = useContext(TicketSlot);
  const setValue = (i, j, v) => {
    s.setValues(s.values.map((row, k) => (k === i ? (j === 0 ? [v, row[1]] : [row[0], v]) : row)));
    s.setConfirmed(false);
  };

  const pickOptions = (i, j) => [...(s.allValues ? s.steps : nearSteps(s.steps, value(i, j), s.buttons[0]?.value)), ...(s.hotel ? [FULL] : [])];
  const pick = (i, j, text) =>
    chips ? (
      // Application page: every value shown as a button (owner, 2026-12-15)
      <div className="form">
        <p className="choice-head" id={`v_${i}_${j}_label`}>{text}</p>
        <ChoiceChips name={`pick_v_${i}_${j}`} labelledBy={`v_${i}_${j}_label`} value={value(i, j)} onChange={(v) => setValue(i, j, v === FULL ? FULL : Number(v))} options={pickOptions(i, j).map((v) => ({ value: v, label: label(v) }))} />
      </div>
    ) : (
      <div className="form">
        <label htmlFor={`v_${i}_${j}`}>{text}</label>
        <select id={`v_${i}_${j}`} value={value(i, j)} onChange={(e) => setValue(i, j, e.target.value === FULL ? FULL : Number(e.target.value))}>
          {pickOptions(i, j).map((v) => (
            <option key={v} value={v}>
              {label(v)}
            </option>
          ))}
        </select>
      </div>
    );

  return (
    <div className="sim-machines form">
      {/* The number 4 appears with step 3, once the simulator is filled in (owner, 2026-12-06: no 1, 2, 4) */}
      {s.filled && <p className="sim-step">{t.step4}</p>}
      {/* The QR tickets show once one pattern has its discount, above the note on what is still missing (owner, 2026-12-17) */}
      {!s.filled && apply && ticket}
      {!s.filled ? (
        <p className="alert" style={{ margin: 0 }}>
          {/* Name the box that is still empty (owner, 2026-12-10), where the texts have it (application page) */}
          {!t.needHours
            ? t.needSim
            : !s.ready || !s.schedule
              ? linkHours(t.needHours)
              : s.rows.some((r) => !r.fixed && r.minutes === 0)
                ? t.needVisit
                : t.needCustomers}
        </p>
      ) : (
        <>
          {/* Equipment cart (owner, 2026-12-10): the machine and, on the application, the two paper roll sets,
              each with − / +; the machine never goes below what the visit patterns need, the rolls start at 0 */}
          {/* Settings change (owner, 2026-12-17): no machine price and no − / +; the shop pays Amano only for the change */}
          {mode !== 'change' && <Cart lang={lang} withPaper={apply} />}
          {estimate && <Estimate lang={lang} monthly={false} />}
          {Array.from({ length: count }, (_, i) => (
            <fieldset key={i} className="order-machine">
              <legend>{t.machine.replace('{n}', i + 1)}</legend>
              {/* Buttons set by the simulator show their value; any other button is the shop's choice */}
              {s.bound(i, 0) ? (
                <p style={{ margin: '0 0 8px' }}>
                  {t.value1}{lang === 'en' ? ': ' : '：'}<strong style={nowrap}>{label(value(i, 0))}</strong>
                </p>
              ) : (
                pick(i, 0, t.value1)
              )}
              {s.bound(i, 1) ? (
                <p style={{ margin: '0 0 8px' }}>
                  {t.value2}{lang === 'en' ? ': ' : '：'}<strong style={nowrap}>{label(value(i, 1))}</strong>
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
          {apply && ticket}
          {Array.from({ length: count }, (_, i) => [0, 1].some((j) => !s.bound(i, j) && (j === 0 || second[i]) && value(i, j) === FULL)).some(Boolean) && (
            <>
              <p className="small">{t.fullHotel}</p>
              <p className="small simx-warn">{t.fullNote}</p>
            </>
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
          {/* The price is in the cart above (owner, 2026-12-10: machine card below the form removed) */}
          {mode === 'order' && (
            <p className="small muted" style={{ margin: 0 }}>
              {t.orderTerms.join('')}
            </p>
          )}
        </>
      )}
      {!apply && (
      <div className="sim-save">
        <button className="btn btn-primary" type="button" onClick={s.save} disabled={!s.filled || !s.dirty || !s.canSave || (s.needConfirm && !s.confirmed)}>
          {t.save}
        </button>
        {s.filled && (
          <span className={s.dirty ? 'small warn' : 'small ok'} role="status">
            {s.dirty ? (s.saved ? t.unsaved : '') : `✓ ${t.saved}`}
          </span>
        )}
      </div>
      )}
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
      <input type="hidden" name="closed_note" value={saved.closedNote || ''} />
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
