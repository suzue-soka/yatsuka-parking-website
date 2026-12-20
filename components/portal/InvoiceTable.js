'use client';

// Partner invoices with a status filter and a PDF button on each row (owner, 2026-12-10).
// rows: [{ id, no, issued, desc, state: 'paid'|'unpaid'|'overdue'|'cancelled', amountText, due }] — due: text for unpaid and overdue rows only
import { portalDash } from '@/lib/content/portal-dash';
import { useState } from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';

export default function InvoiceTable({ rows, lang, title, more }) {
  const L = portalDash(lang);
  const [f, setF] = useState('all');
  const shown = rows.filter((r) => f === 'all' || r.state === f);
  return (
    <div className="pd-card">
      <div className="pd-card-head">
        <h2>{title}</h2>
        <div className="pd-filters" role="group">
          {Object.entries(L.invoices.filters).map(([k, v]) => (
            <button key={k} type="button" className={k === f ? 'is-on' : undefined} aria-pressed={k === f} onClick={() => setF(k)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <div className="table-wrap">
        <table className="pd-table pd-inv">
          <thead>
            <tr>
              {L.invoices.th.map((h, i) => (
                <th key={i} scope="col" className={i === 1 ? 'pd-hide-sm' : i === 4 ? 'right' : undefined}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.length === 0 && (
              <tr>
                <td colSpan={6}>
                  <p className="pd-empty">{L.invoices.none(f)}</p>
                </td>
              </tr>
            )}
            {shown.map((r) => (
              <tr key={r.id}>
                <td className="num nowrap i-no">
                  <Link className="tap" href={`/portal/invoices/${r.id}`}>{r.no}</Link>
                </td>
                <td className="num nowrap pd-hide-sm">{r.issued || '—'}</td>
                <td className="nowrap i-desc">{r.desc}</td>
                <td className="i-state">
                  <span className={`pd-pill is-${r.state}`}>{L.invoices.state[r.state]}</span>
                  {r.due && <span className={`pd-due num nowrap${r.state === 'overdue' ? ' is-late' : ''}`}>{r.due}</span>}
                </td>
                <td className="right num nowrap i-yen">{r.amountText}</td>
                <td className="right i-pdf">
                  <a className="pd-dl" href={`/portal/invoices/${r.id}/pdf`} download>
                    <Download size={14} aria-hidden="true" />
                    PDF
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {more && (
        <p className="pd-more">
          <Link className="tap" href={more.href}>{more.label} ›</Link>
        </p>
      )}
    </div>
  );
}
