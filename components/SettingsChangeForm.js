'use client';

// Settings change of a shop's QR discount ticket machines (owner, 2026-12-06): the shop edits the settings
// with the same simulator as the first order (customer types, buttons, warnings), saves them and sends
// the request. It then follows the first-order flow: 鈴江 approves and the new settings go to Amano.
import { SimProvider, Simulator, MachineFields, SavedFields, useSim } from '@/components/PartnerSim';
import SubmitButton from '@/components/SubmitButton';

function Send({ action, labels, minDate }) {
  const sim = useSim();
  const unsaved = !sim.saved || sim.dirty;
  return (
    <form action={action} className="form" style={{ marginTop: 16 }}>
      <SavedFields />
      <div className="apply-row">
        <label htmlFor="start_on">{labels.startOn}</label>
        <input id="start_on" name="start_on" type="date" required min={minDate} style={{ maxWidth: 220 }} />
      </div>
      <p className="small" style={{ margin: 0 }}>{labels.price}</p>
      {unsaved && <p className="small warn" style={{ margin: 0 }}>{labels.needSave}</p>}
      <SubmitButton className="btn btn-primary" disabled={unsaved}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}

export default function SettingsChangeForm({ lang, initial, action, labels, minDate }) {
  return (
    <SimProvider initial={initial}>
      <Simulator lang={lang} />
      <MachineFields lang={lang} mode="change" />
      <Send action={action} labels={labels} minDate={minDate} />
    </SimProvider>
  );
}
