'use client';

// Admin: read Park Direct's space status file and show what it holds. It changes nothing: an occupied
// (満車) space is not always a contract (owner, 2026-12-01: 92 occupied spaces, 32 Park Direct contracts).
import { useActionState } from 'react';
import { readSpaceFile } from './actions';
import { useLang } from '@/components/LangProvider';
import { parkDirectText } from '@/lib/content/parkdirect';

const num = { whiteSpace: 'nowrap' };

function Result({ state }) {
  const t = parkDirectText(useLang());
  const s = state.summary;
  return (
    <div style={{ marginTop: 'var(--space-xl)' }} aria-live="polite">
      <p className="small muted" style={{ marginBottom: 'var(--space-md)' }}>
        {state.fileName}　{s.sites.map((x) => t.site(x)).join('　')}
      </p>
      <div className="grid compact" style={{ marginBottom: 'var(--space-lg)' }}>
        {[
          [t.spaces, s.total],
          [t.occupied, s.occupied],
          [t.vacant, s.vacant],
        ].map(([label, n]) => (
          <div key={label} className="card stat">
            <span className="small muted">{label}</span>
            <span className="value" style={num}>{t.cars(n)}</span>
          </div>
        ))}
      </div>

      <h3 style={{ marginBottom: 'var(--space-sm)' }}>{t.reasonsTitle}</h3>
      <ul className="small" style={{ marginTop: 0 }}>
        {s.reasons.map((r) => (
          <li key={r.name}>
            {r.name || t.reasonNone}：<span style={num}>{t.cars(r.count)}</span>
          </li>
        ))}
      </ul>

      {s.other.length > 0 && (
        <div className="alert" role="alert">
          <strong>{t.otherTitle}</strong>
          <ul className="small" style={{ margin: 'var(--space-sm) 0 0' }}>
            {s.other.map((r) => (
              <li key={r.name}>
                {r.name}：<span style={num}>{t.cars(r.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 style={{ marginBottom: 'var(--space-sm)' }}>{t.cancelTitle}</h3>
      {s.cancellations.length === 0 ? (
        <p className="small muted" style={{ marginTop: 0 }}>{t.cancelNone}</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {t.th.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.cancellations.map((c) => (
                <tr key={c.space}>
                  <td style={num}>{c.space}</td>
                  <td>{c.status}</td>
                  <td style={num}>{c.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="small" style={{ marginBottom: 0 }}>{t.notContracts}</p>
    </div>
  );
}

export default function SpaceFileForm() {
  const t = parkDirectText(useLang());
  const [state, action, pending] = useActionState(readSpaceFile, null);
  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{t.spaceTitle}</h2>
      <p className="small muted">{t.intro}</p>
      <p className="small muted">{t.how}</p>
      <form action={action} className="form">
        <label htmlFor="file">{t.file}</label>
        <input id="file" name="file" type="file" accept=".csv,text/csv" required />
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? t.busy : t.submit}
        </button>
      </form>
      {state?.error && (
        <div className="alert is-error" role="alert" style={{ marginTop: 'var(--space-lg)' }}>
          {state.error}
        </div>
      )}
      {state?.ok && <Result state={state} />}
    </div>
  );
}
