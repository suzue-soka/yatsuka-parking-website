'use client';

import { useEffect, useRef } from 'react';
import { sortValue, compareSort } from '@/lib/table-sort';

/** Wrap a server-rendered <table> to sort it by clicking a column header (click again to reverse).
 *  - Headers with no text, or with data-nosort, are not sortable (tick boxes, buttons).
 *  - A cell's data-sort attribute, if present, is used instead of its text.
 *  - Rows containing a cell with colSpan (totals, "no data" lines) stay where they are, at the end.
 *  - `initial` = index of the column to sort by (ascending) when the page opens.
 *  - Numbers are compared as numbers (¥, 円, %, commas ignored); empty values ("—") always go last. */
export default function SortableTable({ children, initial }) {
  const ref = useRef(null);

  useEffect(() => {
    const table = ref.current?.querySelector('table');
    const head = table?.tHead?.rows[0];
    const body = table?.tBodies[0];
    if (!head || !body) return;
    const ths = [...head.cells];
    ths.forEach((th) => {
      if (th.textContent.trim() && !('nosort' in th.dataset)) {
        th.classList.add('sortable');
        th.tabIndex = 0;
      }
    });

    const val = (row, i) => {
      const td = row.cells[i];
      return sortValue(td?.dataset.sort ?? td?.textContent);
    };

    const sortBy = (th) => {
      const i = ths.indexOf(th);
      const dir = th.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending';
      ths.forEach((h) => h.removeAttribute('aria-sort'));
      th.setAttribute('aria-sort', dir);
      const rows = [...body.rows];
      const fixed = rows.filter((r) => [...r.cells].some((c) => c.colSpan > 1));
      const data = rows.filter((r) => !fixed.includes(r));
      data.sort((a, b) => compareSort(val(a, i), val(b, i), dir === 'ascending' ? 1 : -1));
      [...data, ...fixed].forEach((r) => body.appendChild(r));
    };

    const onClick = (e) => {
      const th = e.target.closest('th.sortable');
      if (th && head.contains(th) && !e.target.closest('a, button')) sortBy(th);
    };
    const onKey = (e) => {
      const th = e.target.closest('th.sortable');
      if (th && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        sortBy(th);
      }
    };
    if (initial != null && ths[initial]?.classList.contains('sortable')) sortBy(ths[initial]);
    head.addEventListener('click', onClick);
    head.addEventListener('keydown', onKey);
    return () => {
      head.removeEventListener('click', onClick);
      head.removeEventListener('keydown', onKey);
    };
  }, [initial]);

  return (
    <div ref={ref} className="sortable-table">
      {children}
    </div>
  );
}
