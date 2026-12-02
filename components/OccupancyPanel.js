'use client';

// Admin: full-sign (満車) count management (owner, 2026-12-01). The result follows the numbers as
// they are typed; 「保存する」 stores them. The calculation is lib/occupancy.js.
import { useState } from 'react';
import { occupancy, parseCount, MONTHLY_CAP } from '@/lib/occupancy';
import { occupancyText } from '@/lib/content/occupancy';

const str = (v) => (v == null ? '' : String(v));

export default function OccupancyPanel({ lang, action, initial, countsNote }) {
  const t = occupancyText(lang);
  const [contracts, setContracts] = useState(str(initial.contracts));
  const [times, setTimes] = useState(str(initial.timesCars));
  const [own, setOwn] = useState(str(initial.ownCars));
  const [total, setTotal] = useState(str(initial.totalInside));
  const [reserved, setReserved] = useState(str(initial.reservedInside));
  const c = parseCount(contracts);
  const r = occupancy({ contracts: c, timesCars: parseCount(times), ownCars: parseCount(own), totalInside: parseCount(total), reservedInside: parseCount(reserved) });
  if (r.inconsistent) Object.assign(r, { hourlyLeft: null, full: null });
  const num = { whiteSpace: 'nowrap' };
  const field = (id, label, value, set, hint) => (
    <div style={{ flex: '1 1 180px', display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label htmlFor={id}>{label}</label>
      <input id={id} name={id} type="number" inputMode="numeric" min="0" max="9999" step="1" value={value} onChange={(e) => set(e.target.value)} />
      {hint && <span className="small muted">{hint}</span>}
    </div>
  );

  return (
    <div className="card" style={{ marginBottom: 16, ...(r.full ? { borderColor: 'var(--orange)' } : {}) }}>
      <h2 style={{ marginTop: 0, fontSize: 20 }}>{t.title}</h2>
      <div className="grid compact" style={{ marginBottom: 12 }}>
        <div className="card stat">
          <span className="small muted">{t.capacity}</span>
          <span className="value" style={num}>{r.hourlyCapacity == null ? t.none : t.cars(r.hourlyCapacity)}</span>
        </div>
        <div className={`card stat${r.full ? ' attention' : ''}`}>
          <span className="small muted">{t.left}</span>
          <span className="value" style={num}>
            {r.hourlyLeft == null ? t.none : t.cars(Math.max(r.hourlyLeft, 0))}
            {r.full != null && (
              <span className={r.full ? 'warn' : 'ok'} style={{ fontSize: 16, marginLeft: 8 }}>
                {r.full ? t.full : t.open}
              </span>
            )}
          </span>
        </div>
        <div className="card stat">
          <span className="small muted">{t.hourlyInside}</span>
          <span className="value" style={num}>{r.hourlyInside == null || r.inconsistent ? t.none : t.cars(r.hourlyInside)}</span>
        </div>
      </div>

      {c == null && <p className="small muted">{t.enterContracts}</p>}
      {c != null && r.hourlyCapacity == null && <p className="small muted">{t.enterCars}</p>}
      {r.hourlyCapacity != null && r.hourlyLeft == null && !r.inconsistent && <p className="small muted">{t.enterHourly}</p>}
      {r.overCap && <p className="alert" role="alert" style={{ marginBottom: 8 }}>{t.overCap(c - MONTHLY_CAP)}</p>}
      {r.hourlyLeft != null && r.hourlyLeft < 0 && <p className="alert" role="alert" style={{ marginBottom: 8 }}>{t.overBy(-r.hourlyLeft)}</p>}
      {r.inconsistent && <p className="alert" role="alert" style={{ marginBottom: 8 }}>{t.inconsistent}</p>}
      {r.reservedOver && <p className="alert" role="alert" style={{ marginBottom: 8 }}>{t.reservedOver(r.reserved)}</p>}

      <form action={action} className="form" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {field('contracts', t.contracts, contracts, setContracts, t.contractsHint)}
          {field('times', t.timesCars, times, setTimes)}
          {field('own', t.ownCars, own, setOwn)}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          {field('total', t.totalInside, total, setTotal)}
          {field('reserved', t.reservedInside, reserved, setReserved, t.reservedInsideHint)}
        </div>
        <div>
          <button className="btn btn-primary" type="submit">{t.save}</button>
        </div>
      </form>
      <p className="small muted" style={{ margin: '0 0 4px' }}>{t.contractsManual}</p>
      <p className="small muted" style={{ margin: '0 0 8px' }}>{countsNote}</p>

      <ul className="small" style={{ marginBottom: 0 }}>
        {[...t.formula, ...t.notes].map((l) => (
          <li key={l}>{l}</li>
        ))}
      </ul>
    </div>
  );
}
