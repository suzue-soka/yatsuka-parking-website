'use client';

import { useEffect, useRef, useState } from 'react';
// "Publish automatically" yes/no switch; saved as soon as it is changed (the value is remembered).
// Turning it on asks first, because invoices are then sent without a check.
import Switch from '@/components/Switch';

export default function AutoPublishToggle({ action, on, label, yes, no, ask, askYes, back }) {
  const [asking, setAsking] = useState(false);
  const form = useRef(null);
  const box = () => form.current.elements.namedItem('auto');
  const cancel = () => {
    box().checked = false;
    setAsking(false);
    box().focus();
  };
  useEffect(() => setAsking(false), [on]);
  return (
    <form
      action={action}
      ref={form}
      onKeyDown={(e) => asking && e.key === 'Escape' && cancel()}
    >
      <Switch
        name="auto"
        defaultChecked={on}
        onChange={(e) => {
          if (e.currentTarget.checked && !on) setAsking(true);
          else if (asking) setAsking(false);
          else e.currentTarget.form.requestSubmit();
        }}
        yes={yes}
        no={no}
      >
        <strong>{label}</strong>
      </Switch>
      {asking && (
        <div className="confirm-box" role="alertdialog" aria-label={ask}>
          <p style={{ margin: '0 0 10px', fontWeight: 700 }}>{ask}</p>
          <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap' }}>
            <button type="submit" className="btn btn-primary">{askYes}</button>
            <button type="button" className="btn btn-line" autoFocus onClick={cancel}>{back}</button>
          </div>
        </div>
      )}
    </form>
  );
}
