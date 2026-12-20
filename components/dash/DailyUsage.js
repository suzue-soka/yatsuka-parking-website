'use client';

// Portal dashboard: QR tickets per day as bars, and the same days as rows that open to show each
// ticket (owner, 2026-12-06). days: [{ date:'YYYY-MM-DD', count, amount, countText, amountText, items:[{ time, label, yenText }] }]
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

export default function DailyUsage({ days, monthDays, ym, th, none, openLabel, zero, nav }) {
  const [open, setOpen] = useState(null);
  const [hover, setHover] = useState(null);
  const [sort, setSort] = useState({ col: 0, dir: -1 });
  // A day opened from its bar: bring its row into view, since the table can be below the screen (audit P20)
  const fromBar = useRef(false);
  const openRow = useRef(null);
  useEffect(() => {
    if (!open || !fromBar.current) return;
    fromBar.current = false;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    openRow.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }, [open]);
  const by = new Map(days.map((d) => [d.date, d]));
  const max = Math.max(1, ...days.map((d) => d.count));
  const slots = Array.from({ length: monthDays }, (_, i) => `${ym}-${String(i + 1).padStart(2, '0')}`);
  const shown = hover ? by.get(hover) || { date: hover, countText: zero[0], amountText: zero[1] } : null;
  const val = (d) => [d.date, d.count, d.amount][sort.col];
  const rows = [...days].sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
  const head = (i, cls) => (
    <th scope="col" className={`sortable${cls ? ` ${cls}` : ''}`} tabIndex={0} aria-sort={sort.col === i ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
      onClick={() => setSort((s) => ({ col: i, dir: s.col === i ? -s.dir : 1 }))}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSort((s) => ({ col: i, dir: s.col === i ? -s.dir : 1 })); } }}>
      {th[i]}
    </th>
  );
  return (
    <>
      <div className="dz-days-top">
      <div className="dz-days-read small" aria-live="polite">
        {shown ? (
          <>
            <span className="num">{shown.date.replaceAll('-', '/')}</span>　<strong className="num">{shown.countText}</strong>　<span className="num">{shown.amountText}</span>
          </>
        ) : (
          days.length > 0 && <span className="muted">{th[1]}</span>
        )}
      </div>
      <div className="dz-days-nav">
        {nav.map((n) => (
          n.href ? <Link key={n.label} className="chip" href={n.href}>{n.label}</Link> : <span key={n.label} className="chip is-off" aria-disabled="true">{n.label}</span>
        ))}
      </div>
      </div>
      {days.length > 0 && (
      <div className="dz-days" role="group" aria-label={th[1]} onMouseLeave={() => setHover(null)}>
        {slots.map((d, i) => {
          const v = by.get(d)?.count || 0;
          return (
            <button key={d} type="button" tabIndex={-1} className={`dz-day${hover === d ? ' on' : ''}`} onMouseEnter={() => setHover(d)} onFocus={() => setHover(d)} onBlur={() => setHover(null)}
              onClick={() => { if (!v) return; fromBar.current = open !== d; setOpen(open === d ? null : d); }} aria-label={`${d} ${v}`}>
              <span className="dz-day-bar" style={{ height: `${(v / max) * 100}%`, animationDelay: `${i * 12}ms` }} />
              <span className="dz-day-n num">{(i + 1) % 5 === 0 || i === 0 ? i + 1 : ''}</span>
            </button>
          );
        })}
      </div>
      )}
      <div className="table-wrap">
        <table className="dz-open-table">
          <thead>
            <tr>
              {head(0)}
              {head(1, 'right')}
              {head(2, 'right')}
              <th scope="col" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="muted">{none}</td>
              </tr>
            )}
            {rows.map((d) => [
              <tr key={d.date} ref={open === d.date ? openRow : undefined} className={`dz-row${open === d.date ? ' is-open' : ''}`} onClick={() => setOpen(open === d.date ? null : d.date)}>
                <td className="num">{d.date.replaceAll('-', '/')}</td>
                <td className="right num">{d.count}</td>
                <td className="right num">{d.amountText}</td>
                <td className="right">
                  <button type="button" className="dz-toggle" aria-expanded={open === d.date} aria-label={openLabel} onClick={(e) => { e.stopPropagation(); setOpen(open === d.date ? null : d.date); }} />
                </td>
              </tr>,
              open === d.date && (
                <tr key={`${d.date}-x`} className="dz-detail">
                  <td colSpan={4}>
                    <ul>
                      {d.items.map((it, k) => (
                        <li key={k}>
                          <span className="num">{it.time}</span>
                          <span>{it.label}</span>
                          <span className="num">{it.yenText}</span>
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
    </>
  );
}
