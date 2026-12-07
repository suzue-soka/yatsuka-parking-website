'use client';

// Drawings beside the simulator on the application page (owner, 2026-12-07):
// - a simple shop matching the business type; the sky turns from day to night once the opening hours
//   are entered; customers walk in and out with small tickets, more of them for a larger number, and a
//   customer type with a longer visit stays inside longer;
// - under it the QR discount ticket machine with its two buttons: a button with a value changes colour
//   and the value floats above it; a ticket comes out from time to time and when the buttons are pressed.
import { useState } from 'react';
import { useSim } from '@/components/PartnerSim';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';
import { CATEGORIES } from '@/lib/program-data';
import { FULL } from '@/lib/value-items';

// One awning colour and one emblem per business type
const LOOK = {
  retail: '#f27420',
  food: '#c8553d',
  medical: '#2a9d8f',
  beauty: '#c06c84',
  service: '#4a6fa5',
  hotel: '#003870',
  leisure: '#e9a23b',
  finance: '#5b6770',
  other: '#7f9bb8',
};
// Shirt colour of each customer type
const TYPE_COLORS = ['#003870', '#f27420', '#2a9d8f', '#c06c84', '#5b6770'];
// One loop of the walk, in seconds; the keyframes spend 16% of it walking (see globals.css)
const LOOP = 12;
const WALK = LOOP * 0.16;

/** 業種: asked first in step 1, so the shop drawing can match it. */
export function CategoryField({ label, choose, options, required, lang }) {
  const s = useSim();
  const v = applyValuesText(lang).scene;
  return (
    <div className="sim-category form">
      <div className="apply-row">
        <label htmlFor="category">
          {label} <span className="small muted">（{required}）</span>
        </label>
        <select id="category" value={s.category} onChange={(e) => s.setCategory(e.target.value)}>
          <option value="" disabled>
            {choose}
          </option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {options[c]}
            </option>
          ))}
        </select>
      </div>
      {s.filled && !s.canSave && (
        <p className="small simx-warn" role="alert">
          {v.needCategory}
        </p>
      )}
    </div>
  );
}

// Emblem on the shop sign, drawn around (0,0) in white
function Emblem({ kind }) {
  const w = { fill: 'none', stroke: '#fff', strokeWidth: 2.4, strokeLinecap: 'round', strokeLinejoin: 'round' };
  switch (kind) {
    case 'retail':
      return (
        <g {...w}>
          <path d="M-7 -3h14l-1.5 10h-11z" />
          <path d="M-3.5 -3v-2a3.5 3.5 0 0 1 7 0v2" />
        </g>
      );
    case 'food':
      return (
        <g {...w}>
          <path d="M-7 -3h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z" />
          <path d="M4 -1h2a2.5 2.5 0 0 1 0 5h-2" />
        </g>
      );
    case 'medical':
      return <path d="M-2.5 -8h5v5.500h5.500v5h-5.500v5.500h-5v-5.500h-5.500v-5h5.500z" fill="#fff" />;
    case 'beauty':
      return (
        <g {...w}>
          <circle cx="-4.500" cy="5" r="2.600" />
          <circle cx="4.500" cy="5" r="2.600" />
          <path d="M-3 3L5 -8M3 3L-5 -8" />
        </g>
      );
    case 'service':
      return (
        <g {...w}>
          <circle cx="0" cy="0" r="3" />
          <path d="M0 -8v3M0 5v3M-8 0h3M5 0h3M-5.600 -5.600l2.100 2.100M3.500 3.500l2.100 2.100M-5.600 5.600l2.100 -2.100M3.500 -3.500l2.100 -2.100" />
        </g>
      );
    case 'hotel':
      return (
        <g {...w}>
          <path d="M-8 -6v12M-8 2h16v4M8 2v-3a3 3 0 0 0-3-3h-6v6" />
          <circle cx="-4.500" cy="-2" r="1.600" />
        </g>
      );
    case 'leisure':
      return <path d="M0 -8.500l2.600 5.300 5.800 0.800-4.200 4.100 1 5.800L0 4.800l-5.200 2.700 1-5.800-4.200-4.100 5.800-0.800z" fill="#fff" />;
    case 'finance':
      return (
        <g {...w}>
          <path d="M-5 -8L0 -1L5 -8M0 -1v9M-5 0h10M-5 4h10" />
        </g>
      );
    default:
      return <circle cx="0" cy="0" r="4.500" fill="#fff" />;
  }
}

// A walking customer: head, body in the type's colour, legs; `ticket` adds the small paper in the hand
function Person({ color, ticket }) {
  return (
    <g>
      <circle cx="0" cy="-27" r="5" fill="#f3c9a5" />
      <rect x="-5" y="-21" width="10" height="14" rx="4" fill={color} />
      <path className="sc-legs" d="M-2.500 -7v8M2.500 -7v8" stroke="#33415c" strokeWidth="3" strokeLinecap="round" />
      {ticket && (
        <g>
          <path d="M5 -16l6 -2" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <rect x="10" y="-25" width="7" height="9" rx="1" fill="#fff" stroke="#33415c" strokeWidth="1" />
        </g>
      )}
    </g>
  );
}

export function StoreScene({ lang }) {
  const s = useSim();
  const t = applyValuesText(lang);
  const kind = CATEGORIES.includes(s.category) ? s.category : 'other';
  const color = LOOK[kind];
  const hotel = kind === 'hotel';
  // Customer types with a visit time and a number of customers
  const types = s.rows.map((r, k) => ({ k, minutes: r.minutes, n: r.count })).filter((r) => r.minutes > 0 && Number.isInteger(r.n) && r.n >= 1);
  const longest = Math.max(...types.map((r) => r.minutes), 1);
  // More customers in a month, more people on the street (1 for a few, up to 5 per type, 9 in all)
  const people = [];
  types.forEach((r) => {
    const many = Math.min(Math.max(Math.ceil(Math.log10(r.n + 1) * 1.500), 1), 5);
    // A longer visit keeps the customer inside longer before leaving
    const stay = types.length > 1 ? 1 + 5 * (r.minutes / longest) : 2.500;
    for (let i = 0; i < many && people.length < 9; i += 1) {
      const start = ((i / many) * LOOP + r.k * 0.900) % LOOP;
      people.push({ key: `${r.k}-${i}`, k: r.k, start, leave: (start + WALK + stay) % LOOP });
    }
  });
  const top = hotel ? 52 : 92;
  return (
    <div className={`sc${s.ready ? ' is-open' : ''}`}>
      <svg viewBox="0 0 360 220" role="img" aria-label={t.scene.alt}>
        <defs>
          <linearGradient id="sc-sky-g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#bfe0f5" />
            <stop offset="0.420" stopColor="#dcecf7" />
            <stop offset="0.500" stopColor="#ffd9b8" />
            <stop offset="0.580" stopColor="#3b4f86" />
            <stop offset="1" stopColor="#0b2a55" />
          </linearGradient>
          <clipPath id="sc-clip">
            <rect x="0" y="0" width="360" height="220" rx="14" />
          </clipPath>
        </defs>
        <g clipPath="url(#sc-clip)">
          <rect x="0" y="0" width="360" height="220" fill="#eaf2f9" />
          {/* The sky: one disc, day on one half and night on the other, turning once the hours are entered */}
          <g className="sc-sky">
            <circle cx="180" cy="200" r="290" fill="url(#sc-sky-g)" />
            <circle cx="180" cy="20" r="14" fill="#ffc64d" />
            <circle cx="180" cy="380" r="12" fill="#f4f1d0" />
            <circle cx="120" cy="350" r="1.800" fill="#fff" />
            <circle cx="250" cy="340" r="1.800" fill="#fff" />
            <circle cx="90" cy="300" r="1.400" fill="#fff" />
            <circle cx="285" cy="300" r="1.400" fill="#fff" />
          </g>
          <rect x="0" y="190" width="360" height="30" fill="#d9dee6" />
          {/* Customers walking in, behind the door frame */}
          {people.map((p) => (
            <g key={`in-${p.key}`} className="sc-walk sc-in" style={{ animationDelay: `-${(LOOP - p.start).toFixed(2)}s` }}>
              <g transform={`translate(18 ${196 + (p.k % 2) * 6})`}>
                <Person color={TYPE_COLORS[p.k % TYPE_COLORS.length]} />
              </g>
            </g>
          ))}
          {/* The shop */}
          <rect x="108" y={top} width="144" height={190 - top} fill="#fff" stroke="#33415c" strokeWidth="2" />
          {hotel &&
            [124, 166, 208].map((x) => <rect key={x} x={x} y="64" width="28" height="20" rx="2" fill="#cfe3f3" stroke="#33415c" strokeWidth="1.500" />)}
          <rect x="100" y="92" width="160" height="26" rx="4" fill={color} />
          <g transform="translate(180 105)">
            <Emblem kind={kind} />
          </g>
          {/* Awning */}
          <path d="M104 118h152l8 20h-168z" fill={color} />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${123 + i * 38} 118h19l2 20h-21z`} fill="#fff" opacity="0.850" />
          ))}
          <rect x="120" y="146" width="40" height="30" rx="2" fill="#cfe3f3" stroke="#33415c" strokeWidth="1.500" />
          <rect x="168" y="146" width="30" height="44" rx="2" fill="#8fb3d1" stroke="#33415c" strokeWidth="1.500" />
          <circle cx="192" cy="170" r="1.800" fill="#33415c" />
          <rect x="206" y="146" width="34" height="30" rx="2" fill="#cfe3f3" stroke="#33415c" strokeWidth="1.500" />
          <rect className="sc-plate" x="209" y="150" width="28" height="10" rx="2" />
          {/* Customers leaving with their ticket, in front of the shop */}
          {people.map((p) => (
            <g key={`out-${p.key}`} className="sc-walk sc-out" style={{ animationDelay: `-${(LOOP - p.leave).toFixed(2)}s` }}>
              <g transform={`translate(18 ${196 + (p.k % 2) * 6})`}>
                <Person color={TYPE_COLORS[p.k % TYPE_COLORS.length]} ticket />
              </g>
            </g>
          ))}
        </g>
      </svg>
      {types.length > 1 && (
        <p className="sc-legend small">
          {types.map((r) => (
            <span key={r.k}>
              <i style={{ background: TYPE_COLORS[r.k % TYPE_COLORS.length] }} /> {t.type(r.k + 1)}
            </span>
          ))}
        </p>
      )}
      {!s.ready && <p className="small muted sc-hint">{t.scene.hint}</p>}
    </div>
  );
}

export function MachineScene({ lang }) {
  const s = useSim();
  const t = applyValuesText(lang);
  const c = getContent(lang);
  const yen = (n) => c.yen(n.toLocaleString('ja-JP'));
  // Buttons of machine 1: a value once the settings are complete
  const values = [0, 1].map((j) => (s.filled && (j === 0 || s.hasSecond(0)) ? s.machineValue(0, j) : null));
  const [taps, setTaps] = useState(0);
  const press = () => setTaps((n) => n + 1);
  const on = values.some((v) => v != null);
  return (
    <div className={`mc${on ? ' is-on' : ''}`}>
      <svg viewBox="0 0 360 170" role="img" aria-label={t.machine.replace('{n}', 1)}>
        {/* Ticket from time to time, and one more each time the buttons are pressed */}
        <g className="mc-ticket">
          <rect x="161" y="34" width="38" height="50" rx="2" fill="#fff" stroke="#33415c" strokeWidth="1.500" />
          <rect x="169" y="42" width="22" height="22" fill="#33415c" opacity="0.850" />
          <path d="M169 71h22M169 76h14" stroke="#33415c" strokeWidth="1.500" />
        </g>
        {taps > 0 && (
          <g key={taps} className="mc-ticket mc-tap">
            <rect x="161" y="34" width="38" height="50" rx="2" fill="#fff" stroke="#33415c" strokeWidth="1.500" />
            <rect x="169" y="42" width="22" height="22" fill="#33415c" opacity="0.850" />
            <path d="M169 71h22M169 76h14" stroke="#33415c" strokeWidth="1.500" />
          </g>
        )}
        {/* The machine */}
        <g className="mc-buttons" onClick={press} role="button" tabIndex={0} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), press())}>
          <rect x="90" y="78" width="180" height="84" rx="14" fill="#f7f8fa" stroke="#33415c" strokeWidth="2" />
          <rect x="150" y="84" width="60" height="7" rx="3.500" fill="#33415c" />
          {values.map((v, j) => (
            <g key={j} className={`mc-btn${v != null ? ' on' : ''}`}>
              <circle cx={140 + j * 80} cy="128" r="20" />
              <text x={140 + j * 80} y="135" textAnchor="middle">
                {j + 1}
              </text>
            </g>
          ))}
        </g>
        {/* The value floats above its button */}
        {values.map((v, j) =>
          v == null ? null : (
            <g key={`${j}-${v}`} className="mc-value" style={{ animationDelay: `${j * 0.600}s` }}>
              <rect x={(j === 0 ? 112 : 248) - 44} y="40" width="88" height="26" rx="13" />
              <text x={j === 0 ? 112 : 248} y="58" textAnchor="middle">
                {v === FULL ? t.full : yen(v)}
              </text>
            </g>
          ),
        )}
      </svg>
      <p className="small muted sc-hint">{t.scene.tap}</p>
    </div>
  );
}
