'use client';

// Drawings beside the simulator on the application page (owner, 2026-12-07):
// - a simple shop matching the business type; the sky turns from day to night once the opening hours
//   are entered; customers come only by car and leave with a small ticket, more cars for a larger number
//   (see CarPark);
// - under it the QR discount ticket machine with its two buttons: a button with a value changes colour
//   and the value floats above it; a ticket comes out from time to time and when the buttons are pressed.
import { useEffect, useRef, useState } from 'react';
import { useSim } from '@/components/PartnerSim';
import ChoiceChips from '@/components/ChoiceChips';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';
import { CATEGORIES } from '@/lib/program-data';
import { cardLines, CLINIC_WHO } from '@/lib/content/card-lines';
import { programText } from '@/lib/content/program';
import { FULL } from '@/lib/value-items';
import { parseTime } from '@/lib/partner-rate';

// Site palette only (owner, 2026-12-07): navy, orange, their light tints, white
const NAVY = '#003870';
const ORANGE = '#f27420';
const NAVY_L = '#d5deea';
const ORANGE_L = '#ffe3cf';
const LINE = { stroke: NAVY, strokeWidth: 2, strokeLinejoin: 'round' };
const GLASS = { fill: NAVY_L, ...LINE, strokeWidth: 1.5 };
// Shirt colour of each customer type
const TYPE_COLORS = [NAVY, ORANGE, '#7f9bb8', '#b8470b', '#5b6770'];
// One loop of the walk, in seconds; the keyframes spend 16% of it walking (see globals.css)
// One day of the drawing (the same timing as the sky animation in globals.css); it starts at 06:00. The day
// (06:00-18:00) takes DAY_S seconds and the night passes faster, in NIGHT_S seconds (owner, 2026-12-17)
const DAY_S = 20;
const NIGHT_S = 10;
const LOOP = DAY_S + NIGHT_S;
const DAWN = 360;
const DUSK = 1080;
// Time between two turns of the added pieces (store name, pin, telephone burst, envelope, cars)
const TURN_MS = 3500;
// Cars in the car park (owner, 2026-12-07): each car comes on its own: it parks in a free space chosen at
// random, its customer walks to the door, stays inside a random time up to the visit pattern's time on the
// drawing's clock,
// walks back with a ticket and the car leaves. Several cars can come at once, and a car can arrive while
// another customer is inside. Only in the opening hours: a car comes only if the shop is still open when it
// leaves. Seconds of each part (the keyframes sc-arrive, sc-depart, sc-path-in, sc-path-out in globals.css):
const ARRIVE = 0.9;
const STROLL = 1;
const DEPART = 0.9;
// Minutes of the drawing's clock in one second, by day and by night
const MIN_PER_S = (DUSK - DAWN) / DAY_S;
const NIGHT_MIN_PER_S = (1440 - DUSK + DAWN) / NIGHT_S;
const isDay = (m) => m >= DAWN && m < DUSK;
// The clock `t` seconds after the drawing started at 06:00
const clockAt = (t) => {
  const x = t % LOOP;
  return x < DAY_S ? DAWN + x * MIN_PER_S : (DUSK + (x - DAY_S) * NIGHT_MIN_PER_S) % 1440;
};
// The clock `sec` seconds after minute `m`
const clockLater = (m, sec) => {
  let r = m;
  for (let left = sec; left > 0; left -= 0.25) r = (r + Math.min(left, 0.25) * (isDay(r) ? MIN_PER_S : NIGHT_MIN_PER_S)) % 1440;
  return r;
};
const BAYS = 10;

/**
 * Under the 業種 chips (owner, 2026-12-22, option A): the business line of the map sign card picked from a list
 * for that 業種 (a required menu), 「その他」 last (then the shop writes it with the pencil on the card); clinics also pick how the
 * card names their customers. Texts in lib/content/card-lines.js.
 */
function CardLineFields({ lang, choose, required }) {
  const s = useSim();
  const t = programText(lang).sign;
  const lines = cardLines(s.category);
  return (
    <>
      {lines.length > 0 && (
        <div className="apply-row">
          {/* A menu, the lists are long (owner, 2026-12-22); required: the card has no general name any more */}
          <label htmlFor="card_kind" className="apply-label">
            {t.kindLabel} <span className="small muted">{lang === 'en' ? `(${required})` : `（${required}）`}</span>
          </label>
          <select id="card_kind" name="card_kind" required value={s.kind} onChange={(e) => s.setKind(e.target.value)}>
            <option value="" disabled>
              {choose}
            </option>
            {lines.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </div>
      )}
      {s.category === 'medical' && (
        <div className="apply-row">
          <span id="card-who-label" className="apply-label">{t.whoLabel}</span>
          <ChoiceChips name="card_who" labelledBy="card-who-label" value={s.who || CLINIC_WHO[0]} onChange={s.setWho} options={CLINIC_WHO.map((v) => ({ value: v, label: v }))} />
        </div>
      )}
    </>
  );
}

/** 業種: second field of step 1 店舗・事業者の情報, so the shop drawing can match it (owner, 2026-12-07). */
// `changed` (the tag text, re-submission form, owner 2026-12-09) marks a business type Suzue corrected
export function CategoryField({ label, choose, options, required, lang, changed = null, chips = false }) {
  const s = useSim();
  const head = (
    <>
      {label} <span className="small muted">{lang === 'en' ? `(${required})` : `（${required}）`}</span>
      {changed && <span className="changed-tag">{changed}</span>}
    </>
  );
  // Application page: every kind of business shown as a button (owner, 2026-12-15)
  if (chips)
    return (
      <div className="sim-category form">
        <div className={`apply-row${changed ? ' is-changed' : ''}`}>
          <span id="category-label" className="apply-label">{head}</span>
          <ChoiceChips
            name="category_pick"
            required
            labelledBy="category-label"
            value={s.category}
            onChange={(c) => {
              s.setCategory(c);
              s.setKind('');
              s.setWho('');
            }}
            options={CATEGORIES.map((c) => ({ value: c, label: options[c] }))}
          />
        </div>
        <CardLineFields lang={lang} choose={choose} required={required} />
      </div>
    );
  return (
    <div className="sim-category form">
      <div className={`apply-row${changed ? ' is-changed' : ''}`}>
        <label htmlFor="category">
          {label} <span className="small muted">{lang === 'en' ? `(${required})` : `（${required}）`}</span>
          {changed && <span className="changed-tag">{changed}</span>}
        </label>
        <select id="category" required value={s.category} onChange={(e) => s.setCategory(e.target.value)}>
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

// The door every building shares: customers walk in here
const Door = () => (
  <g>
    <rect x="166" y="146" width="28" height="44" rx="2" fill={NAVY} {...LINE} />
    {/* The leaf swings aside while the shop is open (see .is-doors-open in globals.css) */}
    <g className="sc-leaf">
      <rect x="166" y="146" width="28" height="44" rx="2" fill="#fff" {...LINE} />
      <rect x="170" y="150" width="20" height="18" rx="1" {...GLASS} />
      <circle cx="189" cy="174" r="1.800" fill={NAVY} />
    </g>
  </g>
);
const Sign = ({ x = 180, y, w = 44, h = 22, kind, fill = NAVY }) => (
  <g>
    <rect x={x - w / 2} y={y} width={w} height={h} rx="4" fill={fill} />
    <g transform={`translate(${x} ${y + h / 2}) scale(0.800)`}>
      <Emblem kind={kind} />
    </g>
  </g>
);
// Striped awning between x1 and x2, hanging from y
const Awning = ({ x1, x2, y, fill = ORANGE }) => {
  const n = Math.round((x2 - x1) / 18);
  const w = (x2 - x1) / n;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${x1 + i * w} ${y}h${w}v12a${w / 2} ${w / 2} 0 0 1 -${w} 0z`} fill={i % 2 ? '#fff' : fill} {...LINE} strokeWidth="1.500" />
      ))}
    </g>
  );
};

/** One building shape per business type (owner, 2026-12-07), drawn with few fills from the site palette. */
function Building({ kind }) {
  switch (kind) {
    case 'retail': // wide shop front, striped awning, two display windows
      return (
        <g>
          <rect x="100" y="100" width="160" height="90" fill="#fff" {...LINE} />
          <Sign y={74} w={70} h={26} kind={kind} />
          <Awning x1={96} x2={264} y={118} />
          <rect x="110" y="146" width="48" height="34" {...GLASS} />
          <rect x="202" y="146" width="48" height="34" {...GLASS} />
          <Door />
        </g>
      );
    case 'food': // cafe: pitched roof (no chimney: owner, 2026-12-07), round-top window, small awning, table outside
      return (
        <g>
          <path d="M98 108L180 60L262 108z" fill={ORANGE_L} {...LINE} />
          <rect x="108" y="108" width="144" height="82" fill="#fff" {...LINE} />
          <Sign y={84} w={40} h={22} kind={kind} fill={ORANGE} />
          <path d="M116 180v-24a18 18 0 0 1 36 0v24z" {...GLASS} />
          {/* The awning sits above the window, same width; the window is level with the round-top one */}
          <rect x="200" y="154" width="46" height="26" {...GLASS} />
          <Awning x1={200} x2={246} y={134.300} />
          <path d="M268 190v-16M258 174h20" stroke={NAVY} strokeWidth="2.500" strokeLinecap="round" />
          <Door />
        </g>
      );
    case 'medical': // clinic: flat roof, cross on a roof sign, wide entrance canopy
      return (
        <g>
          <rect x="96" y="96" width="168" height="94" fill="#fff" {...LINE} />
          <rect x="92" y="90" width="176" height="8" fill={NAVY} />
          <Sign y={62} w={30} h={28} kind={kind} fill={ORANGE} />
          {[106, 134, 206, 234].map((x) => (
            <rect key={x} x={x} y="108" width="20" height="22" {...GLASS} />
          ))}
          <rect x="150" y="134" width="60" height="8" fill={NAVY_L} {...LINE} strokeWidth="1.500" />
          <rect x="106" y="150" width="48" height="26" {...GLASS} />
          <rect x="206" y="150" width="48" height="26" {...GLASS} />
          <Door />
        </g>
      );
    case 'beauty': // salon: narrow, tall, arched window, barber pole beside the door
      return (
        <g>
          <path d="M124 190V88a56 56 0 0 1 112 0v102z" fill="#fff" {...LINE} />
          <Sign y={64} w={40} h={22} kind={kind} />
          <path d="M136 180v-44a16 16 0 0 1 20 -15v59z" {...GLASS} />
          <path d="M204 180v-59a16 16 0 0 1 20 15v44z" {...GLASS} />
          <rect x="246" y="134" width="10" height="46" rx="5" fill="#fff" {...LINE} strokeWidth="1.500" />
          <path d="M246 146l10 -6M246 158l10 -6M246 170l10 -6" stroke={ORANGE} strokeWidth="3" />
          <rect x="244" y="180" width="14" height="10" fill={NAVY} />
          <Door />
        </g>
      );
    case 'service': // service shop: flat front, sign band, round window like a laundry
      return (
        <g>
          <rect x="100" y="92" width="160" height="98" fill="#fff" {...LINE} />
          <rect x="100" y="92" width="160" height="26" fill={NAVY} />
          <g transform="translate(180 105) scale(0.800)">
            <Emblem kind={kind} />
          </g>
          <circle cx="226" cy="156" r="20" {...GLASS} />
          <circle cx="226" cy="156" r="11" fill="#fff" {...LINE} strokeWidth="1.500" />
          <rect x="112" y="140" width="40" height="36" {...GLASS} />
          <Door />
        </g>
      );
    case 'hotel': // hotel: three floors of windows, roof sign, entrance canopy
      return (
        <g>
          <rect x="110" y="44" width="140" height="146" fill="#fff" {...LINE} />
          <Sign y={22} w={36} h={22} kind={kind} />
          {[58, 86, 114].map((y) => [122, 152, 188, 218].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="20" height="18" {...GLASS} />))}
          <Door />
          {/* The canopy ends at the top of the door and is drawn over it */}
          <path d="M146 136h68l8 10h-84z" fill={ORANGE} {...LINE} strokeWidth="1.500" />
        </g>
      );
    case 'leisure': // leisure: stepped front with a marquee and a row of lights
      return (
        <g>
          <path d="M96 190V112h20V88h128v24h20v78z" fill="#fff" {...LINE} />
          <rect x="124" y="96" width="112" height="30" rx="4" fill={ORANGE} />
          <g transform="translate(180 111)">
            <Emblem kind={kind} />
          </g>
          {[132, 148, 164, 196, 212, 228].map((x) => (
            <circle key={x} cx={x} cy="134" r="2.500" fill={NAVY} />
          ))}
          <rect x="108" y="146" width="44" height="34" {...GLASS} />
          <rect x="208" y="146" width="44" height="34" {...GLASS} />
          <Door />
        </g>
      );
    case 'finance': // bank or office: pediment and columns
      return (
        <g>
          <path d="M96 98L180 58L264 98z" fill="#fff" {...LINE} />
          <g transform="translate(180 84) scale(0.800)">
            <g fill="none" stroke={NAVY} strokeWidth="2.400" strokeLinecap="round">
              <path d="M-5 -8L0 -1L5 -8M0 -1v9M-5 0h10M-5 4h10" />
            </g>
          </g>
          <rect x="100" y="98" width="160" height="10" fill={NAVY} />
          <rect x="104" y="108" width="152" height="74" fill="#fff" {...LINE} />
          {[112, 138, 212, 238].map((x) => (
            <rect key={x} x={x} y="108" width="10" height="74" fill={NAVY_L} {...LINE} strokeWidth="1.500" />
          ))}
          <rect x="96" y="182" width="168" height="8" fill="#fff" {...LINE} />
          <Door />
        </g>
      );
    default: // any other business: small house-like shop
      return (
        <g>
          <path d="M104 112L180 70L256 112z" fill={NAVY_L} {...LINE} />
          <rect x="112" y="112" width="136" height="78" fill="#fff" {...LINE} />
          <rect x="122" y="146" width="34" height="30" {...GLASS} />
          <rect x="204" y="146" width="34" height="30" {...GLASS} />
          <Door />
        </g>
      );
  }
}

// A walking customer: head, body in the type's colour, legs; `ticket` adds the small paper in the hand
function Person({ color, ticket }) {
  return (
    <g>
      <circle cx="0" cy="-27" r="5" fill="#fff" stroke="#003870" strokeWidth="1.500" />
      <rect x="-5" y="-21" width="10" height="14" rx="4" fill={color} />
      <path className="sc-legs" d="M-2.500 -7v8M2.500 -7v8" stroke="#003870" strokeWidth="3" strokeLinecap="round" />
      {ticket && (
        <g>
          <path d="M5 -16l6 -2" stroke={color} strokeWidth="3" strokeLinecap="round" />
          <rect x="10" y="-25" width="7" height="9" rx="1" fill="#fff" stroke="#003870" strokeWidth="1" />
        </g>
      )}
    </g>
  );
}

// Pieces added as the form is filled in (owner, 2026-12-07: the drawing is the progress gauge). Each one moves
// once when it appears and then stays still; only the telephone burst comes back from time to time.
// A parked car for a visit pattern, side view, standing on y=0
function Car({ color }) {
  return (
    <g>
      <path d="M5 -12L10 -19H22L28 -12z" fill={color} stroke={NAVY} strokeWidth="1.500" strokeLinejoin="round" />
      <path d="M11.500 -13.500L13.500 -17H16v3.500zM18 -17h3.300l3 3.500H18z" fill="#fff" />
      <rect x="1" y="-13" width="32" height="9" rx="3" fill={color} stroke={NAVY} strokeWidth="1.500" />
      <circle cx="9" cy="-3.500" r="3.500" fill={NAVY} />
      <circle cx="25" cy="-3.500" r="3.500" fill={NAVY} />
      <circle cx="9" cy="-3.500" r="1.200" fill="#fff" />
      <circle cx="25" cy="-3.500" r="1.200" fill="#fff" />
    </g>
  );
}
// Width of a name in the drawing's units, to fit it on the sign board
const textWidth = (str, size) => [...str].reduce((a, ch) => a + (/[\u0000-\u024f]/.test(ch) ? 0.6 : 1) * size, 0);
// The name in one line, or in two lines when it is long; cut with … only when two lines are not enough
function fitName(name, room) {
  for (let size = 12; size >= 10; size -= 1) if (textWidth(name, size) <= room) return { lines: [name], size };
  const size = 10;
  const chars = [...name];
  let i = 1;
  while (i < chars.length && textWidth(chars.slice(0, i + 1).join(''), size) <= room) i += 1;
  // Break at a space when there is one near the end of the first line
  const sp = chars.slice(0, i).lastIndexOf(' ');
  const cut = sp > 0 ? sp : i;
  const first = chars.slice(0, cut).join('').trim();
  let rest = chars.slice(cut).join('').trim();
  if (textWidth(rest, size) > room) {
    let r = [...rest];
    while (r.length > 1 && textWidth(`${r.join('')}…`, size) > room) r = r.slice(0, -1);
    rest = `${r.join('')}…`;
  }
  return { lines: [first, rest], size };
}
// Left wall of each building at the sign's height, so the bracket starts on the wall
const WALL_X = { retail: 100, food: 108, medical: 96, beauty: 124, service: 100, hotel: 110, leisure: 96, finance: 104 };
// Store name: a sign hanging from a bracket on the shop's left wall, lit like a neon sign that flickers on
// at its turn (owner, 2026-12-07: "blinking like a neon", "hanging from the wall")
function NameSign({ name, logo, kind }) {
  const { lines, size } = fitName(name, 70);
  const wall = WALL_X[kind] ?? 112;
  const bracket = (
    <g>
      <path d={`M${wall} 112H12`} stroke={NAVY} strokeWidth="3" strokeLinecap="round" />
      <path d={`M${wall} 128L${wall - 18} 112`} stroke={NAVY} strokeWidth="2" strokeLinecap="round" />
      <path d="M22 112v8M82 112v8" stroke={NAVY} strokeWidth="1.500" />
    </g>
  );
  // With a logo chosen in step 6 the board shows the logo instead of the name (owner, 2026-12-07)
  if (logo)
    return (
      <g>
        {bracket}
        <rect x="10" y="120" width="84" height="40" rx="5" fill="#fff" stroke={NAVY} strokeWidth="2" />
        <image href={logo} x="15" y="124" width="74" height="32" preserveAspectRatio="xMidYMid meet" />
        <rect className="sc-neon" x="13" y="123" width="78" height="34" rx="3" fill="none" stroke={ORANGE} strokeWidth="2" filter="url(#sc-glow)" />
      </g>
    );
  return (
    <g>
      {bracket}
      <rect x="10" y="120" width="84" height="40" rx="5" fill={NAVY} />
      <g className="sc-neon" filter="url(#sc-glow)">
        <rect x="13" y="123" width="78" height="34" rx="3" fill="none" stroke={ORANGE} strokeWidth="1.500" />
        {lines.map((l, i) => (
          <text key={i} x="52" y={(lines.length === 1 ? 140 : 134 + i * 12) + size / 3} textAnchor="middle" fontSize={size} fontWeight="700" fill="#fff">
            {l}
          </text>
        ))}
      </g>
    </g>
  );
}
// Address: a map pin that drops onto the ground beside the shop
const MapPin = () => (
  <g>
    <ellipse cx="318" cy="190" rx="9" ry="3" fill={NAVY} opacity=".25" />
    <g className="sc-drop">
      <path d="M318 188c-9-12-14-19-14-26a14 14 0 0 1 28 0c0 7-5 14-14 26z" fill={ORANGE} stroke={NAVY} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="318" cy="162" r="5.500" fill="#fff" stroke={NAVY} strokeWidth="1.500" />
    </g>
  </g>
);
// Phone number: a ringing telephone that pops up now and then
function RingBurst() {
  // A desk telephone with "Ring Ring" under it, no speech bubble (owner, 2026-12-07: option 2)
  return (
    <g className="sc-ring" style={{ transformOrigin: '312px 72px' }}>
      <g stroke={NAVY} strokeLinejoin="round">
        <path d="M292 46c0-6 8-9 20-9s20 3 20 9v3h-9v-3h-22v3h-9z" fill={ORANGE} strokeWidth="2" />
        <path d="M304 52h16l9 24h-34z" fill={ORANGE} strokeWidth="2" />
        <circle cx="312" cy="65" r="6.500" fill="#fff" strokeWidth="1.500" />
        <circle cx="312" cy="65" r="1.800" fill={NAVY} stroke="none" />
      </g>
      <path d="M288 54q-4 7 0 14M283 51q-6 10 0 20M336 54q4 7 0 14M341 51q6 10 0 20" fill="none" stroke={NAVY} strokeWidth="1.800" strokeLinecap="round" />
      <text x="312" y="96" textAnchor="middle" fontSize="14" fontWeight="900" fontStyle="italic" fill={ORANGE} stroke={NAVY} strokeWidth="0.900" paintOrder="stroke">
        Ring Ring
      </text>
    </g>
  );
}
// Email: an envelope flies in and stays in the mailbox beside the door
const Mail = () => (
  <g>
    <rect x="281" y="168" width="4" height="22" fill={NAVY} />
    <path d="M272 154h22v14h-22z" fill="#fff" stroke={NAVY} strokeWidth="2" strokeLinejoin="round" />
    <path d="M272 154a11 7 0 0 1 22 0" fill={NAVY_L} stroke={NAVY} strokeWidth="2" />
    <rect x="293" y="150" width="3" height="10" fill={ORANGE} />
    <g className="sc-fly">
      <rect x="275" y="142" width="16" height="11" rx="1.500" fill="#fff" stroke={NAVY} strokeWidth="1.500" />
      <path d="M275.500 143l7.500 5.500 7.500-5.500" fill="none" stroke={ORANGE} strokeWidth="1.500" strokeLinejoin="round" />
    </g>
  </g>
);

// More customers in a month, more cars (1 for a few, up to 3 per visit pattern, 6 in all)
function carSlots(types) {
  const slots = [];
  types.forEach((r) => {
    const many = Math.min(Math.max(Math.ceil(Math.log10(r.n + 1)), 1), 3);
    for (let i = 0; i < many && slots.length < 6; i += 1) slots.push({ key: `${r.k}-${i}`, k: r.k, stay: Math.min(r.minutes / MIN_PER_S, 8) });
  });
  return slots;
}

function CarPark({ types, ready, canCome }) {
  const slots = carSlots(types);
  const slotsKey = slots.map((x) => `${x.key}:${x.stay.toFixed(2)}`).join(',');
  // Before the hours are entered there is no clock: one car per pattern stands in its space (the gauge)
  const [still, setStill] = useState(false);
  useEffect(() => setStill(window.matchMedia('(prefers-reduced-motion: reduce)').matches), []);
  // The visits under way: slot key -> { id, bay }
  const [visits, setVisits] = useState({});
  useEffect(() => {
    if (!ready || still) return undefined;
    const used = new Set();
    const timers = [];
    let id = 0;
    const later = (fn, sec) => timers.push(setTimeout(fn, sec * 1000));
    const plan = (slot, wait) =>
      later(() => {
        // The customer stays a random time, at most the visit pattern's time (owner, 2026-12-08)
        const stay = slot.stay * (0.15 + 0.85 * Math.random());
        const total = ARRIVE + STROLL * 2 + stay + DEPART;
        const free = Array.from({ length: BAYS }, (_, i) => i).filter((i) => !used.has(i));
        if (!free.length || !canCome.current(total)) return plan(slot, 0.5 + Math.random());
        const bay = free[Math.floor(Math.random() * free.length)];
        used.add(bay);
        id += 1;
        setVisits((v) => ({ ...v, [slot.key]: { id, bay, stay } }));
        later(() => {
          used.delete(bay);
          setVisits((v) => {
            const n = { ...v };
            delete n[slot.key];
            return n;
          });
          plan(slot, 0.3 + Math.random() * 3);
        }, total);
      }, wait);
    slots.forEach((slot) => plan(slot, Math.random() * 3));
    return () => {
      timers.forEach(clearTimeout);
      setVisits({});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotsKey, ready, still]);
  if (!ready || still)
    return types.slice(0, BAYS).map((r, i) => (
      <g key={`car-${r.k}`} transform={`translate(${i * 36 + 1} 256)`}>
        <g className="sc-car" style={{ '--from': `${-(i * 36 + 40)}px` }}>
          <Car color={TYPE_COLORS[r.k % TYPE_COLORS.length]} />
        </g>
      </g>
    ));
  const on = slots.filter((x) => visits[x.key]);
  return (
    <g>
      {on.map((x) => {
        const { id, bay, stay } = visits[x.key];
        const leave = ARRIVE + STROLL * 2 + stay;
        return (
          <g key={`car-${x.key}-${id}`} transform={`translate(${bay * 36 + 1} 256)`}>
            <g
              className="sc-come"
              style={{ '--from': `${-(bay * 36 + 40)}px`, '--to': `${360 - bay * 36 + 4}px`, animationDelay: `0s, ${leave.toFixed(2)}s` }}
            >
              <Car color={TYPE_COLORS[x.k % TYPE_COLORS.length]} />
            </g>
          </g>
        );
      })}
      {on.map((x) => {
        const { id, bay, stay } = visits[x.key];
        const color = TYPE_COLORS[x.k % TYPE_COLORS.length];
        const style = (delay) => ({ '--cx': `${bay * 36 + 17}px`, animationDelay: `${delay.toFixed(2)}s` });
        return (
          <g key={`walk-${x.key}-${id}`}>
            <g className="sc-path sc-path-in" style={style(ARRIVE)}>
              <Person color={color} />
            </g>
            <g className="sc-path sc-path-out" style={style(ARRIVE + STROLL + stay)}>
              <Person color={color} ticket />
            </g>
          </g>
        );
      })}
    </g>
  );
}

export function StoreScene({ lang }) {
  const s = useSim();
  const t = applyValuesText(lang, 'apply');
  const shop = s.shop || {};
  const kind = CATEGORIES.includes(s.category) ? s.category : 'other';
  // Customer types with a visit time and a number of customers
  // A fixed-amount pattern has no visit time; its customers stay 1 hour on the drawing's clock (owner, 2026-12-16)
  const types = s.rows.map((r, k) => ({ k, minutes: r.fixed ? 60 : r.minutes, n: r.count })).filter((r) => r.minutes > 0 && Number.isInteger(r.n) && r.n >= 1);
  // The drawing's clock: one day in LOOP seconds, starting at 06:00 when the hours are entered. The doors are
  // open and customers come only inside the opening hours entered (every block, so a lunch break closes them).
  const [minute, setMinute] = useState(DAWN);
  // The added pieces take turns (owner, 2026-12-07: instead of the telephone burst alone, rotate through
  // the others): every few seconds the next piece plays its own animation again.
  const pieces = [
    (shop.name || shop.logo) && 'sign',
    shop.address && 'pin',
    shop.phone && 'ring',
    shop.email && 'mail',
  ].filter(Boolean);
  const [turn, setTurn] = useState({ n: 0, last: {}, piece: null });
  const piecesKey = pieces.join(',');
  useEffect(() => {
    if (!piecesKey || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const list = piecesKey.split(',');
    const id = setTimeout(
      () =>
        setTurn((t) => {
          const n = t.n + 1;
          const piece = list[n % list.length];
          return { n, last: { ...t.last, [piece]: n }, piece };
        }),
      TURN_MS,
    );
    return () => clearTimeout(id);
  }, [piecesKey, turn]);
  // A piece is drawn anew (and so animated again) when its turn comes: its key changes
  const k = (piece) => `${piece}-${turn.last[piece] || 0}`;
  useEffect(() => {
    if (!s.ready) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMinute(null);
      return undefined;
    }
    const t0 = performance.now();
    const id = setInterval(() => setMinute(clockAt((performance.now() - t0) / 1000)), 250);
    return () => clearInterval(id);
  }, [s.ready]);
  const spans = s.periods.filter((x) => x.oh && x.ch).map((x) => [parseTime(`${x.oh}:${x.om}`), parseTime(`${x.ch}:${x.cm}`)]);
  const openNow = s.ready && (minute == null || spans.some(([a, b]) => (a < b ? minute >= a && minute < b : a === b || minute >= a || minute < b)));
  const openAt = (m) => spans.some(([a, b]) => (a < b ? m >= a && m < b : a === b || m >= a || m < b));
  // Asked by each car before it comes: open now and still open when it would leave
  const canCome = useRef(() => false);
  canCome.current = (sec) => openNow && (minute == null || openAt(clockLater(minute, sec)));
  const clock = minute == null ? '' : `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(Math.floor((minute % 60) / 10) * 10).padStart(2, '0')}`;
    return (
    <div className={`sc${s.ready ? ' is-open' : ''}${openNow ? ' is-doors-open' : ''}`}>
      <svg viewBox="0 0 360 262" role="img" aria-label={t.scene.alt}>
        <defs>
          <linearGradient id="sc-day" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffe3cf" />
            <stop offset="1" stopColor="#fff8f2" />
          </linearGradient>
          <linearGradient id="sc-night" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9fb3cd" />
            <stop offset="1" stopColor="#d5deea" />
          </linearGradient>
          {/* Orange glow of the neon name sign */}
          <filter id="sc-glow" x="-20%" y="-40%" width="140%" height="180%">
            <feDropShadow dx="0" dy="0" stdDeviation="1.600" floodColor="#f27420" floodOpacity=".9" />
          </filter>
          <clipPath id="sc-clip">
            <rect x="0" y="0" width="360" height="262" rx="14" />
          </clipPath>
        </defs>
        <g clipPath="url(#sc-clip)">
          {/* Sky in the site colours: light orange by day, light navy by night, one fading into the other;
              the sun and then the moon cross over the shop from one side to the other */}
          <rect x="0" y="0" width="360" height="220" fill="#f4f6f9" />
          <rect className="sc-day" x="0" y="0" width="360" height="220" fill="url(#sc-day)" />
          <rect className="sc-night" x="0" y="0" width="360" height="220" fill="url(#sc-night)" />
          <g className="sc-sun">
            <circle cx="180" cy="26" r="13" fill="#f27420" />
          </g>
          <g className="sc-moon">
            <circle cx="180" cy="26" r="12" fill="#fff" stroke="#003870" strokeWidth="1.500" />
            <circle cx="186" cy="22" r="9" fill="#b8c7da" />
          </g>
          <rect x="0" y="190" width="360" height="30" fill="#e6eaf0" />
          {/* The car park under the street: one bay per visit pattern, filled by a car of its colour */}
          <rect x="0" y="220" width="360" height="42" fill="#c9d0da" />
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} d={`M${i * 36} 226v30`} stroke="#fff" strokeWidth="2" />
          ))}
          {/* The shop, shaped by the business type */}
          <Building kind={kind} />
          {(shop.name || shop.logo) && <NameSign key={`${shop.logo ? 'logo' : 'name'}-${k('sign')}`} name={shop.name || ''} logo={shop.logo} kind={kind} />}
          {shop.address && <MapPin key={k('pin')} />}
          {shop.email && <Mail key={k('mail')} />}
          <rect className="sc-plate" x="150" y="194" width="60" height="4" rx="2" />
          {/* Cars and their customers, drawn over the street so the customers pass in front of the shop */}
          <CarPark types={types} ready={s.ready} canCome={canCome} />
          {shop.phone && <RingBurst key={k('ring')} />}
          {s.ready && clock && (
            <text className="sc-clock" x="14" y="26">
              {clock}
            </text>
          )}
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

// One animated machine per machine needed; each button shows its value and the customer types that use it.
// These replaced the simulator's step 3 おすすめのボタン設定 on /partners (owner, 2026-12-07).
export function MachineScene({ lang }) {
  const s = useSim();
  const n = s.filled ? s.needed : 1;
  return Array.from({ length: n }, (_, i) => <OneMachine key={i} index={i} last={i === n - 1} many={n > 1} lang={lang} />);
}

function OneMachine({ index, last, many, lang }) {
  const s = useSim();
  const t = applyValuesText(lang, 'apply');
  const c = getContent(lang);
  const yen = (n) => c.yen(n.toLocaleString('ja-JP'));
  // Buttons of this machine: a value once the settings are complete
  const values = [0, 1].map((j) => (s.filled && (j === 0 || s.hasSecond(index)) ? s.machineValue(index, j) : null));
  const types = [0, 1].map((j) => (s.filled && s.buttons[index * 2 + j] ? s.buttons[index * 2 + j].types : []));
  const [taps, setTaps] = useState(0);
  const press = () => setTaps((n) => n + 1);
  const on = values.some((v) => v != null);
  // Drawn after the real machine (owner, 2026-12-07): white body seen from its front corner, the dark panel
  // with two lamps and the two square buttons, the paper cover behind it with the slot the ticket comes out
  // of, and the lower base with its front opening. Colours from the site palette.
  const ticket = (
    <g>
      <polygon points="168.2,92.0 206.8,111.4 206.8,61.400000000000006 168.2,42.0" fill="#fff" {...LINE} strokeWidth="1.500" />
      <polygon points="176.2,56.0 192.2,64.0 192.2,80.0 176.2,72.0" fill={NAVY} />
      <path d="M176.2 80.0l22 11" stroke={NAVY} strokeWidth="1.500" />
    </g>
  );
  const BUTTONS = [
    { points: '135.0,118.3 155.2,128.4 182.1,117.3 161.8,107.2', x: 158.5, y: 117.8, lx: 112 },
    { points: '158.9,130.2 179.1,140.3 206.0,129.3 185.8,119.2', x: 182.4, y: 129.8, lx: 266 },
  ];
  return (
    <div className={`mc${on ? ' is-on' : ''}`}>
      {many && <p className="mc-name">{t.machine.replace('{n}', index + 1)}</p>}
      <div className="mc-draw">
      <svg viewBox="0 0 360 220" role="img" aria-label={t.machine.replace('{n}', index + 1)}>
        <defs>
          <clipPath id={`mc-slot-${index}`}>
            <polygon points="165.2,0 209.8,0 209.8,112.9 165.2,93.5" />
          </clipPath>
        </defs>
        {/* A demonstration only: a click prints a sample ticket; kept out of the keyboard order, since the drawing is
            one image for screen readers (owner, 2026-12-15) */}
        <g className="mc-buttons" onClick={press}>
          {/* Body: front and side faces with the lower base, then the top */}
          <polygon points="84,104 176,150 176,202 84,156" fill="#fff" {...LINE} strokeWidth="2.500" />
          <polygon points="176,150 288,104 288,156 176,202" fill="#eef1f5" {...LINE} strokeWidth="2.500" />
          <polygon points="84,140 176,186 176,202 84,156" fill="#e6eaf0" {...LINE} strokeWidth="1.500" />
          <polygon points="176,186 288,140 288,156 176,202" fill="#dfe4ec" {...LINE} strokeWidth="1.500" />
          <polygon points="94,149 118,161 118,167 94,155" fill={NAVY} />
          <polygon points="84,104 196,58 288,104 176,150" fill="#f7f8fa" {...LINE} strokeWidth="2.500" />
          {/* Paper cover, its raised hatch and the slot */}
          <polygon points="160.2,91.1 208.1,115.0 255.1,95.7 207.3,71.8" fill="#eef1f5" {...LINE} strokeWidth="1.500" />
          <polygon points="174.3,92.0 207.4,108.6 238.8,95.7 205.7,79.2" fill="#fff" {...LINE} strokeWidth="1.500" />
          <path d="M168.2 92.0L206.8 111.4" stroke={NAVY} strokeWidth="3.500" strokeLinecap="round" />
          <path d="M160.8 79.2l8 4M169.8 75.5l8 4M178.7 71.8l8 4" stroke={NAVY} strokeWidth="1.200" strokeLinecap="round" />
          {/* Panel: two lamps and the two buttons */}
          <polygon points="96.2,104.0 177.2,144.5 215.3,128.8 134.3,88.4" fill={NAVY} {...LINE} strokeWidth="1.500" />
          <circle cx="123.6" cy="100.3" r="2" fill="#fff" />
          <circle cx="134.6" cy="105.8" r="2" fill="#fff" />
          {BUTTONS.map((b, j) => (
            <g key={j} className={`mc-btn${values[j] != null ? ' on' : ''}`}>
              <polygon points={b.points} />
              <text x={b.x} y={b.y + 5.500} textAnchor="middle">
                {j + 1}
              </text>
            </g>
          ))}
        </g>
        {/* Ticket from time to time, and one more each time the machine is pressed */}
        <g clipPath={`url(#mc-slot-${index})`}>
          <g className="mc-ticket">{ticket}</g>
          {taps > 0 && (
            <g key={taps} className="mc-ticket mc-tap">
              {ticket}
            </g>
          )}
        </g>
        {/* One tag per button (owner, 2026-12-07): the button's number in orange, the visit pattern(s) with
            their numbers on the first line and the discount value under it */}
        {BUTTONS.map((b, j) => {
          if (values[j] == null) return null;
          const title = types[j].length ? t.type(types[j].map((k) => k + 1).join(lang === 'en' ? ',' : '・')) : '';
          return (
            <g key={`${j}-${values[j]}`} className="mc-value" style={{ animationDelay: `${j * 0.600}s` }}>
              <rect x={b.lx - 66} y="4" width="132" height="46" rx="12" />
              <rect className="mc-value-n" x={b.lx - 60} y="18" width="18" height="18" rx="3" />
              <text className="mc-value-nt" x={b.lx - 51} y="32" textAnchor="middle">
                {j + 1}
              </text>
              <text className="mc-value-title" x={b.lx + 11} y="23" textAnchor="middle" textLength={textWidth(title, 13) > 102 ? 102 : undefined} lengthAdjust="spacingAndGlyphs">
                {title}
              </text>
              <text x={b.lx + 11} y="43" textAnchor="middle">
                {values[j] === FULL ? t.full : yen(values[j])}
              </text>
            </g>
          );
        })}
      </svg>
      </div>
      {last && <p className="small muted sc-hint">{t.scene.tap}</p>}
    </div>
  );
}
