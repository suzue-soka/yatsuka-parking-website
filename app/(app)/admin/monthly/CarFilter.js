'use client';

// Search and status filter over the server-rendered list of monthly cars (audit, 2026-12-13): rows that do
// not match are hidden, nothing is loaded again.
import { useEffect, useRef, useState } from 'react';
import { askText } from '@/lib/content/admin-ask';

const norm = (s) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function CarFilter({ F, status, lang, children }) {
  const ref = useRef(null);
  const [q, setQ] = useState('');
  const [st, setSt] = useState('');
  const [n, setN] = useState([0, 0]);
  // Cars per status, shown on each chip (owner, 2026-12-21, UI UX Pro Max audit item 5)
  const [per, setPer] = useState({});

  // After every render, so that rows changed by an action are filtered too
  useEffect(() => {
    const rows = [...(ref.current?.querySelectorAll('tbody tr') || [])];
    const want = norm(q);
    let shown = 0;
    rows.forEach((tr) => {
      const cells = [...tr.cells].slice(0, 5).map((c) => c.textContent).join('|');
      const on = (!st || tr.dataset.status === st) && (!want || norm(cells).includes(want));
      tr.hidden = !on;
      if (on) shown += 1;
    });
    if (n[0] !== shown || n[1] !== rows.length) setN([shown, rows.length]);
    const c = {};
    rows.forEach((tr) => { c[tr.dataset.status] = (c[tr.dataset.status] || 0) + 1; });
    if (Object.keys(status).some((k) => (c[k] || 0) !== (per[k] || 0))) setPer(c);
  });

  return (
    <div ref={ref} style={{ marginTop: 'var(--space-xl)' }}>
      <div className="car-filter">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={F.search} placeholder={F.search} />
        <div className="pd-filters" role="group">
          {[['', F.all], ...Object.entries(status)].map(([k, v]) => (
            <button key={k} type="button" className={st === k ? 'is-on' : undefined} aria-pressed={st === k} onClick={() => setSt(k)}>
              {v}
              <span className="chip-n num">{k ? per[k] || 0 : n[1]}</span>
            </button>
          ))}
        </div>
        <span className="small muted num" aria-live="polite">{askText(lang).filter.count(n[0], n[1])}</span>
      </div>
      {n[0] === 0 && n[1] > 0 && <p className="small muted">{F.none}</p>}
      {children}
    </div>
  );
}
