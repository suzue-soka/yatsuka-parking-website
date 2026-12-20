'use client';

// Columns (one per month or day, stacked by series) and the same data as a table whose rows open
// (admin revenue page, owner 2026-12-06).
// cols: [{ key, axis, year, name, parts:[{ tone, value }], read, cells:[text], sort:[value], detail:[{ label, text, tone }] }]
// A scale with gridlines on the left, and a year under the first month and every January (owner, 2026-12-21,
// UI UX Pro Max audit item 4). line: one line through the days instead of columns (site statistics, 30 and 90 days).
import { useState } from 'react';
import { useLang } from '@/components/LangProvider';

// 4 or 5 round steps from 0 to just above the highest value
function niceTicks(max) {
  const raw = Math.max(max, 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const n = raw / pow;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(v);
  return { top, ticks };
}
const trim = (v) => String(Math.round(v * 10) / 10);
function tickLabel(v, unit, lang) {
  if (unit !== 'yen') return v.toLocaleString(lang === 'en' ? 'en-GB' : 'ja-JP');
  if (lang === 'en') return v >= 1e6 ? `¥${trim(v / 1e6)}M` : v >= 1e3 ? `¥${trim(v / 1e3)}k` : `¥${v}`;
  return v >= 1e4 ? `${trim(v / 1e4)}万${lang === 'zh' ? '日元' : '円'}` : `${v}${lang === 'zh' ? '日元' : '円'}`;
}

export default function Columns({ cols, th, legend, hint, openLabel, tableOrder = 1, height = 180, tableToggle, unit = 'count', line = false }) {
  const lang = useLang();
  const [open, setOpen] = useState(null);
  const [hover, setHover] = useState(null);
  const [showTable, setShowTable] = useState(!tableToggle);
  const sums = cols.map((c) => c.parts.reduce((s, p) => s + p.value, 0));
  const { top: max, ticks } = niceTicks(Math.max(0, ...sums));
  const axisH = cols.some((c) => c.year) ? 36 : 20;
  const at = (f) => `calc(${axisH}px + (100% - ${axisH}px) * ${f})`;
  const shown = cols.find((c) => c.key === hover);
  const rows = tableOrder === 1 ? cols : [...cols].reverse();
  const hasDetail = cols.some((c) => c.detail);
  return (
    <>
      {legend && (
        <ul className="dz-legend rv-legend">
          {legend.map((l) => (
            <li key={l.tone}>
              <span className={`dz-key dz-${l.tone}`} aria-hidden="true" />
              <span className="dz-legend-label">{l.label}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="dz-days-read small" aria-live="polite">
        {shown ? (
          <>
            <span className="num">{shown.name}</span>　<strong className="num">{shown.read}</strong>
          </>
        ) : (
          <span className="muted">{hint}</span>
        )}
      </div>
      <div className="ch-plot" style={{ '--axis': `${axisH}px` }}>
        <div className="ch-y" style={{ height }} aria-hidden="true">
          {ticks.map((v) => (
            <span key={v} className="num" style={{ bottom: at(v / max) }}>{tickLabel(v, unit, lang)}</span>
          ))}
        </div>
        {/* A group of buttons, not an image: an image cannot hold buttons for screen readers */}
        <div className={`dz-days rv-cols ch-area${line ? ' is-line' : ''}`} style={{ height }} role="group" aria-label={th[1]}
          onMouseLeave={() => setHover(null)}>
          {ticks.map((v) => (
            <span key={v} className={`ch-grid${v === 0 ? ' is-zero' : ''}`} style={{ bottom: at(v / max) }} aria-hidden="true" />
          ))}
          {line && (
            <svg className="ch-line" viewBox={`0 0 ${cols.length} 100`} preserveAspectRatio="none" aria-hidden="true">
              <polyline points={sums.map((v, i) => `${i + 0.5},${100 - (v / max) * 100}`).join(' ')} vectorEffect="non-scaling-stroke" />
            </svg>
          )}
          {cols.map((c, i) => (
            <button key={c.key} type="button" tabIndex={-1} className={`dz-day${hover === c.key ? ' on' : ''}`} aria-label={`${c.name} ${c.read}`}
              onMouseEnter={() => setHover(c.key)} onFocus={() => setHover(c.key)} onBlur={() => setHover(null)}
              onClick={() => { setHover(c.key); if (c.detail) { setShowTable(true); setOpen(open === c.key && showTable ? null : c.key); } }}>
              {line ? (
                <span className="ch-dot" style={{ bottom: `${(sums[i] / max) * 100}%` }} />
              ) : (
                <span className="rv-col" style={{ height: `${(sums[i] / max) * 100}%`, animationDelay: `${i * 15}ms` }}>
                  {c.parts.filter((p) => p.value > 0).map((p) => (
                    <span key={p.tone} className={`dz-${p.tone}`} style={{ flexGrow: p.value, flexBasis: 0 }} />
                  ))}
                </span>
              )}
              <span className="dz-day-n num">
                {c.axis}
                {c.year && <span className="ch-yr">{c.year}</span>}
              </span>
            </button>
          ))}
        </div>
      </div>
      {tableToggle && (
        <button type="button" className="btn btn-line rv-table-toggle" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
          {tableToggle[showTable ? 1 : 0]}
        </button>
      )}
      {showTable && (
      <div className="table-wrap rv-open">
        <table className="dz-open-table">
          <thead>
            <tr>
              {th.map((h, i) => (
                <th key={h} scope="col" className={i ? 'right' : ''}>{h}</th>
              ))}
              {hasDetail && <th scope="col" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => [
              <tr key={c.key} className={`${c.detail ? 'dz-row' : ''}${open === c.key ? ' is-open' : ''}`} onClick={() => c.detail && setOpen(open === c.key ? null : c.key)}>
                {c.cells.map((v, i) => (
                  <td key={i} className={i ? 'right num' : 'num'}>{v}</td>
                ))}
                {hasDetail && (
                  <td className="right">
                    <button type="button" className="dz-toggle" aria-expanded={open === c.key} aria-label={openLabel}
                      onClick={(e) => { e.stopPropagation(); setOpen(open === c.key ? null : c.key); }} />
                  </td>
                )}
              </tr>,
              open === c.key && (
                <tr key={`${c.key}-x`} className="dz-detail">
                  <td colSpan={c.cells.length + 1}>
                    <ul className="rv-detail">
                      {c.detail.map((d) => (
                        <li key={d.label}>
                          <span className={`dz-key dz-${d.tone}`} aria-hidden="true" />
                          <span>{d.label}</span>
                          <span className="num">{d.text}</span>
                        </li>
                      ))}
                    </ul>
                  </td>
                </tr>
              ),
            ])}
          </tbody>
        </table>
      </div>
      )}
    </>
  );
}
