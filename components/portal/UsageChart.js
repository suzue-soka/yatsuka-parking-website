'use client';

// QR tickets used and parking cost per day (30 days) or per month (6 months, 1 year) (owner, 2026-12-10).
// series: { '30d' | '6m' | '1y': [{ key, label, tickets, cost, costText }] }
import { portalDash } from '@/lib/content/portal-dash';
import { useEffect, useRef, useState } from 'react';

const H = 220;
const P = { l: 34, r: 52, t: 14, b: 26 };

function nice(max) {
  if (max <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(max));
  const f = max / p;
  return ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((x) => f <= x) || 10) * p;
}

export default function UsageChart({ series, lang }) {
  const L = portalDash(lang);
  const [range, setRange] = useState('30d');
  const box = useRef(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    if (!box.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, []);
  const [hover, setHover] = useState(null);
  const pts = series[range];
  const empty = pts.every((p) => p.tickets === 0);
  // Four equal steps with round numbers on both axes.
  const maxN = Math.max(4, nice(Math.max(...pts.map((p) => p.tickets)) / 4) * 4);
  const maxY = Math.max(400, nice(Math.max(...pts.map((p) => p.cost)) / 4) * 4);
  const X = (i) => P.l + ((W - P.l - P.r) * (pts.length === 1 ? 0.5 : i / (pts.length - 1)));
  const Yn = (v) => H - P.b - ((H - P.t - P.b) * v) / maxN;
  const Yy = (v) => H - P.b - ((H - P.t - P.b) * v) / maxY;
  const line = (f) => pts.map((p, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${f(p).toFixed(1)}`).join('');
  const room = Math.max(1, Math.floor((W - P.l - P.r) / 48));
  const step = Math.max(1, Math.ceil(pts.length / room));
  const h = hover != null ? pts[hover] : null;
  // Keyboard: the arrow keys move along the points (audit P20)
  const onKey = (e) => {
    const last = pts.length - 1;
    const to = { ArrowLeft: Math.max(0, (hover ?? last + 1) - 1), ArrowRight: Math.min(last, (hover ?? last) + 1), Home: 0, End: last }[e.key];
    if (to == null) return;
    e.preventDefault();
    setHover(to);
  };

  return (
    <div className="pd-card pd-chart" ref={box}>
      <div className="pd-card-head">
        <h2>{L.chart.title}</h2>
        <div className="pd-seg" role="group" aria-label={L.chart.rangeLabel}>
          {Object.entries(L.chart.ranges).map(([k, v]) => (
            <button key={k} type="button" className={k === range ? 'is-on' : undefined} aria-pressed={k === range} onClick={() => { setRange(k); setHover(null); }}>
              {v}
            </button>
          ))}
        </div>
      </div>
      {empty ? (
        <p className="pd-empty">{L.chart.empty}</p>
      ) : (
        <div className="pd-chart-wrap" role="group" tabIndex={0} aria-label={`${L.chart.title} ${L.chart.keys}`} onMouseLeave={() => setHover(null)} onKeyDown={onKey} onFocus={(e) => e.target.matches(':focus-visible') && setHover((x) => x ?? pts.length - 1)} onBlur={() => setHover(null)}>
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
            {[0, 1, 2, 3, 4].map((k) => {
              const y = P.t + ((H - P.t - P.b) * k) / 4;
              return (
                <g key={k}>
                  <line x1={P.l} x2={W - P.r} y1={y} y2={y} className="pd-grid" />
                  <text x={P.l - 6} y={y + 4} textAnchor="end" className="pd-axis num">{Math.round(maxN * (1 - k / 4))}</text>
                  <text x={W - P.r + 6} y={y + 4} className="pd-axis pd-axis-cost num">{Math.round(maxY * (1 - k / 4)).toLocaleString('ja-JP')}</text>
                </g>
              );
            })}
            <path d={`${line((p) => Yn(p.tickets))}L${X(pts.length - 1)},${H - P.b}L${X(0)},${H - P.b}Z`} className="pd-area" />
            <path d={line((p) => Yn(p.tickets))} className="pd-line" />
            <path d={line((p) => Yy(p.cost))} className="pd-line-cost" />
            {hover != null && <line x1={X(hover)} x2={X(hover)} y1={P.t} y2={H - P.b} className="pd-cursor" />}
            {pts.map((p, i) => (
              <g key={p.key}>
                {(i % step === 0 || i === pts.length - 1) && (
                  <text x={X(i)} y={H - 8} textAnchor="middle" className="pd-axis num">{p.label}</text>
                )}
                <rect x={X(i) - (W - P.l - P.r) / pts.length / 2} y={P.t} width={(W - P.l - P.r) / pts.length} height={H - P.t - P.b} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            ))}
          </svg>
          {h && (
            <div className="pd-tip" role="status" style={{ left: `${(X(hover) / W) * 100}%` }}>
              <strong className="num">{h.label}</strong>
              <span className="num">{L.chart.tickets} {h.tickets}</span>
              <span className="num">{L.chart.cost} {h.costText}</span>
            </div>
          )}
        </div>
      )}
      <div className="pd-legend">
        <span>{L.chart.tickets}</span>
        <span className="is-cost">{L.chart.cost}</span>
      </div>
    </div>
  );
}
