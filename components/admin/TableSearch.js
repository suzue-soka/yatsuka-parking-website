'use client';

// A search box over a server-rendered table (owner, 2026-12-21, design-system audit M4): rows whose text
// does not contain the words are hidden, nothing is loaded again. Same behaviour as the monthly cars filter.
import { useEffect, useRef, useState } from 'react';
import { useLang } from '@/components/LangProvider';
import { askText } from '@/lib/content/admin-ask';

const T = {
  ja: { search: '検索（番号・名前・内容）', none: '該当する行はありません。' },
  en: { search: 'Search (number, name, details)', none: 'No matching rows.' },
  zh: { search: '搜索（编号、名称、内容）', none: '没有符合的行。' },
};
const norm = (s) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

export default function TableSearch({ children }) {
  const lang = useLang();
  const t = T[lang] || T.ja;
  const ref = useRef(null);
  const [q, setQ] = useState('');
  const [n, setN] = useState([0, 0]);

  useEffect(() => {
    const rows = [...(ref.current?.querySelectorAll('tbody tr') || [])].filter((tr) => !tr.querySelector('td[colspan]'));
    const want = norm(q);
    let shown = 0;
    rows.forEach((tr) => {
      const on = !want || norm(tr.textContent).includes(want);
      tr.hidden = !on;
      if (on) shown += 1;
    });
    if (n[0] !== shown || n[1] !== rows.length) setN([shown, rows.length]);
  });

  return (
    <div ref={ref}>
      {n[1] > 0 && (
        <div className="car-filter">
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={t.search} placeholder={t.search} />
          <span className="small muted num" aria-live="polite">{askText(lang).filter.count(n[0], n[1])}</span>
        </div>
      )}
      {n[0] === 0 && n[1] > 0 && <p className="small muted">{t.none}</p>}
      {children}
    </div>
  );
}
