// Contract card of Times car share (owner, 2026-12-22): a fixed-price contract, not a monthly one. Name, approval
// date and number of cars; opened, every approval with its signed contract, and the link to our terms.
import { ChevronDown } from 'lucide-react';

export default function FleetContract({ F, lang, approvals, current }) {
  const C = F.contract;
  return (
    <details className="card fleet-fold fleet-contract">
      <summary>
        <span>
          <h2>{C.name}</h2>
          <span className="fleet-contract-now">
            {current ? (
              <>
                <span className="nowrap">{C.approved(current.approved_on)}</span> <span className="nowrap">{C.cars(current.cars)}</span>
              </>
            ) : (
              C.none
            )}
          </span>
        </span>
        <span className="fleet-see">
          {C.see}
          <ChevronDown size={18} aria-hidden="true" />
        </span>
      </summary>
      {approvals.length > 0 && (
        <ol className="fleet-approvals">
          {approvals.map((a) => (
            <li key={a.id}>
              <span>{C.approved(a.approved_on)}</span>
              <strong>{C.cars(a.cars)}</strong>
              <span className="muted">{C.from(a.starts_on)}</span>
              {a.id === current?.id && <span className="pd-pill is-paid">{C.now}</span>}
              {a.pdf_path && (
                <a className="btn btn-line" href={`/fleet/contract/${a.id}`} target="_blank" rel="noopener">
                  {C.pdf}
                </a>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="fleet-terms">
        <a href={lang === 'ja' ? '/terms' : `/${lang}/terms`} target="_blank" rel="noopener">{C.terms}</a> <span className="muted">{C.termsNote}</span>
      </p>
    </details>
  );
}
