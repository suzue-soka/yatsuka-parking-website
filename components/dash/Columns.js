'use client';

// Columns (one per month or day, stacked by series) and the same data as a table whose rows open
// (admin revenue page, owner 2026-12-06).
// cols: [{ key, axis, name, parts:[{ tone, value }], read, cells:[text], sort:[value], detail:[{ label, text, tone }] }]
import { useState } from 'react';

export default function Columns({ cols, th, legend, hint, openLabel, tableOrder = 1, height = 180, tableToggle }) {
  const [open, setOpen] = useState(null);
  const [hover, setHover] = useState(null);
  const [showTable, setShowTable] = useState(!tableToggle);
  const max = Math.max(1, ...cols.map((c) => c.parts.reduce((s, p) => s + p.value, 0)));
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
      <div className="dz-days rv-cols" style={{ height }} role="img" aria-label={th[1]} onMouseLeave={() => setHover(null)}>
        {cols.map((c, i) => (
          <button key={c.key} type="button" className={`dz-day${hover === c.key ? ' on' : ''}`} aria-label={`${c.name} ${c.read}`}
            onMouseEnter={() => setHover(c.key)} onFocus={() => setHover(c.key)} onBlur={() => setHover(null)}
            onClick={() => { if (c.detail) { setShowTable(true); setOpen(open === c.key && showTable ? null : c.key); } }}>
            <span className="rv-col" style={{ height: `${(c.parts.reduce((s, p) => s + p.value, 0) / max) * 100}%`, animationDelay: `${i * 15}ms` }}>
              {c.parts.filter((p) => p.value > 0).map((p) => (
                <span key={p.tone} className={`dz-${p.tone}`} style={{ flexGrow: p.value, flexBasis: 0 }} />
              ))}
            </span>
            <span className="dz-day-n num">{c.axis}</span>
          </button>
        ))}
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
