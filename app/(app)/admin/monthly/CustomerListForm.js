'use client';

// Admin: load Park Direct's 顧客リスト出力 (customer list export) into the monthly cars list
// (owner, 2026-12-01). Cars not in the file are listed, never changed.
import { useActionState } from 'react';
import { loadCustomerList } from './actions';
import { useLang } from '@/components/LangProvider';
import { parkDirectText } from '@/lib/content/parkdirect';
import HelpTitle from '@/components/HelpTitle';

const num = { whiteSpace: 'nowrap' };

export default function CustomerListForm() {
  const t = parkDirectText(useLang()).customers;
  const [state, action, pending] = useActionState(loadCustomerList, null);
  return (
    <div className="card">
      <HelpTitle help={t.intro} style={{ marginTop: 0 }}>{t.title}</HelpTitle>
      <form action={action} className="form">
        <label htmlFor="customer-file">{t.file}</label>
        <input id="customer-file" name="file" type="file" accept=".csv,text/csv" required />
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? t.busy : t.submit}
        </button>
      </form>
      {state?.error && (
        <div className="alert is-error" role="alert" style={{ marginTop: 'var(--space-lg)' }}>
          {state.error}
        </div>
      )}
      {state?.ok && (
        <div style={{ marginTop: 'var(--space-lg)' }} aria-live="polite">
          <p className="ok" style={{ marginBottom: 'var(--space-md)' }}>{t.done(state)}</p>
          {state.missingList.length > 0 && (
            <div className="alert" role="alert">
              {t.missing(state.missingList.length)}
              <ul className="small" style={{ margin: 'var(--space-sm) 0 0' }}>
                {state.missingList.map((m, i) => (
                  <li key={i}>
                    <span style={num}>{m.space}</span>　{m.name}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
