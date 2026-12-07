'use client';

// Settings change of a shop's QR discount ticket machines (owner, 2026-12-06): the shop edits the settings
// with the same simulator as the first order (customer types, buttons, warnings), saves them and sends
// the request. It then follows the first-order flow: 鈴江 approves and the new settings go to Amano.
import { SimProvider, Simulator, MachineFields, SavedFields, useSim, SuggestedButtons } from '@/components/PartnerSim';
import { useState } from 'react';
import SubmitButton from '@/components/SubmitButton';

function Send({ action, labels, minDate }) {
  const sim = useSim();
  const unsaved = !sim.saved || sim.dirty;
  // The whole set of machines, or one machine only (owner, 2026-12-06)
  const [scope, setScope] = useState('all');
  const tooMany = scope === 'one' && sim.saved && sim.saved.count > 1;
  return (
    <form action={action} className="form" style={{ marginTop: 16 }}>
      <SavedFields />
      <fieldset className="apply-row" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend style={{ padding: 0, fontWeight: 700 }}>{labels.scope}</legend>
        <div style={{ display: 'grid', gap: 6 }}>
          {[['all', labels.scopeAll], ['one', labels.scopeOne]].map(([v, text]) => (
            <label key={v} className="check">
              <input type="radio" name="scope" value={v} checked={scope === v} onChange={() => setScope(v)} />
              <span>{text}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {scope === 'one' && (
        <div className="apply-row">
          <label htmlFor="target">{labels.target}</label>
          <input id="target" name="target" type="text" required maxLength={200} />
        </div>
      )}
      {tooMany && <p className="small simx-warn" style={{ margin: 0 }}>{labels.oneOnly}</p>}
      <div className="apply-row">
        <label htmlFor="start_on">{labels.startOn}</label>
        <input id="start_on" name="start_on" type="date" required min={minDate} style={{ maxWidth: 220 }} />
      </div>
      <p className="small" style={{ margin: 0 }}>{labels.price}</p>
      {unsaved && <p className="small warn" style={{ margin: 0 }}>{labels.needSave}</p>}
      <SubmitButton className="btn btn-primary" disabled={unsaved || tooMany}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}

export default function SettingsChangeForm({ lang, initial, action, labels, minDate }) {
  return (
    <SimProvider initial={initial}>
      <Simulator lang={lang} />
      {/* Step 3 left the simulator (owner, 2026-12-07, /partners); kept here right after it */}
      <SuggestedButtons lang={lang} />
      <MachineFields lang={lang} mode="change" />
      <Send action={action} labels={labels} minDate={minDate} />
    </SimProvider>
  );
}
