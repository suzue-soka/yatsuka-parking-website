'use client';

// Admin: read Park Direct's space status file, then put the occupied count into the full-sign panel.
import { useActionState } from 'react';
import Link from 'next/link';
import { readSpaceFile, applyContracts } from './actions';
import { useLang } from '@/components/LangProvider';
import { parkDirectText } from '@/lib/content/parkdirect';

const num = { whiteSpace: 'nowrap' };

function Result({ first }) {
  const t = parkDirectText(useLang());
  const [state, action, pending] = useActionState(applyContracts, first);
  const s = state.summary;
  return (
    <div style={{ marginTop: 16 }} aria-live="polite">
      <p className="small muted" style={{ marginBottom: 8 }}>
        {state.fileName}　{s.sites.map((x) => t.site(x)).join('　')}
      </p>
      <div className="grid compact" style={{ marginBottom: 12 }}>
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

      <h3 style={{ fontSize: 16, marginBottom: 4 }}>{t.reasonsTitle}</h3>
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
          <ul className="small" style={{ margin: '4px 0 0' }}>
            {s.other.map((r) => (
              <li key={r.name}>
                {r.name}：<span style={num}>{t.cars(r.count)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <h3 style={{ fontSize: 16, marginBottom: 4 }}>{t.cancelTitle}</h3>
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

      <p style={{ marginBottom: 8 }}>{state.current == null ? t.currentNone : t.current(state.current)}</p>
      {state.error && <p className="alert" role="alert">{state.error}</p>}
      {state.applied != null && <p className="ok">{t.applied(state.applied)}</p>}
      {state.current === s.occupied ? (
        state.applied == null && <p className="small muted">{t.same}</p>
      ) : (
        <form action={action}>
          <input type="hidden" name="count" value={s.occupied} />
          <input type="hidden" name="file_name" value={state.fileName} />
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? t.busy : t.apply(s.occupied)}
          </button>
        </form>
      )}
      <p style={{ marginTop: 12 }}>
        <Link href="/admin">{t.openPanel}</Link>
      </p>
    </div>
  );
}

export default function SpaceFileForm() {
  const t = parkDirectText(useLang());
  const [state, action, pending] = useActionState(readSpaceFile, null);
  return (
    <div className="card">
      <p style={{ marginTop: 0 }}>{t.intro}</p>
      <p className="small muted">{t.how}</p>
      <form action={action} className="form">
        <label htmlFor="file">{t.file}</label>
        <input id="file" name="file" type="file" accept=".csv,text/csv" required />
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? t.busy : t.submit}
        </button>
      </form>
      {state?.error && (
        <div className="alert" role="alert" style={{ marginTop: 12 }}>
          {state.error}
        </div>
      )}
      {state?.ok && <Result key={`${state.fileName}-${state.summary.occupied}-${state.current}`} first={state} />}
    </div>
  );
}
