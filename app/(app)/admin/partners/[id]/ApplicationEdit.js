'use client';

import AddressInput from '@/components/AddressInput';

// Suzue's correction of an application (owner, 2026-12-09): the same fields and simulator as the shop's
// form, filled in with what the shop sent. Sending emails the corrections and a re-submission link; the
// application itself changes only when the shop re-submits.
import { SimProvider, Simulator, MachineFields, SavedFields, useSim } from '@/components/PartnerSim';
import { CategoryField } from '@/components/SimScene';
import { useState } from 'react';
import SubmitButton from '@/components/SubmitButton';
import { SignPreview } from '@/components/SignSheet';
import PostcodeInput from '@/components/PostcodeInput';
import BillingAddressField from '@/components/BillingAddressField';
import { postcodeText } from '@/lib/postcode';
import { programText } from '@/lib/content/program';
import { applyValuesText } from '@/lib/content/apply-values';
import { requestResubmission } from '../../actions';

function Row({ id, label, children }) {
  return (
    <div className="apply-row">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

const ENTRY_KEYS = ['store', 'public_phone', 'website'];

function Fields({ id, lang, fields, R, sheet, base }) {
  const t = programText(lang);
  const P = postcodeText(lang);
  const v = applyValuesText(lang, 'apply');
  const sim = useSim();
  // The entries the sheet preview is drawn from, read from the form as they are typed (owner, 2026-12-24)
  // Only these text boxes: a re-render on a menu's input event put the menu back before its change event
  // reached the simulator, so 負担のしかた could not be changed (owner reported it 2026-12-24; cause found by Claude)
  const pick = (f) => Object.fromEntries(ENTRY_KEYS.map((k) => [k, String((f.get ? f.get(k) : f[k]) || '').trim()]));
  const [entries, setEntries] = useState(() => pick(fields));
  const text = (name, label, extra = {}) => (
    <Row id={`edit_${name}`} label={label}>
      {name === 'address' ? (
        <AddressInput id={`edit_${name}`} name={name} defaultValue={fields[name]} maxLength={300} {...extra} />
      ) : (
        <input id={`edit_${name}`} name={name} defaultValue={fields[name]} maxLength={name === 'website' ? 300 : 200} {...extra} />
      )}
    </Row>
  );
  return (
    <form action={requestResubmission} className="form apply-form" onInput={(e) => ENTRY_KEYS.includes(e.target.name) && setEntries(pick(new FormData(e.currentTarget)))}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="category" value={sim.category} />
      <SavedFields />
      {/* Same order as the application form (owner, 2026-12-24 "+++") */}
      {text('store', t.f.store, { required: true })}
      <CategoryField lang={lang} label={t.f.category} choose={t.choose} options={t.categories} required={t.required} />
      <Row id="edit_postal_code" label={P.label}>
        <div>
          <PostcodeInput id="edit_postal_code" name="postal_code" required defaultValue={fields.postal_code} hint={P.hint} bad={P.bad} replaceSaved />
        </div>
      </Row>
      {text('address', t.f.address, { required: true })}
      {text('public_phone', t.f.publicPhone, { required: true, type: 'tel' })}
      {text('website', t.f.website)}
      {text('company', t.f.company)}
      {text('representative', t.f.representative, { required: true })}
      {/* Billing address, as on the application under 代表者名 (owner, 2026-12-25: Suzue types it, the shop checks it) */}
      <div className="apply-row">
        <span className="apply-spacer" aria-hidden="true" />
        <BillingAddressField t={t.f} postcode={P} defaultValue={fields.billing_address} defaultPostcode={fields.billing_postal_code} replaceSaved />
      </div>
      {text('contact', t.f.contact, { required: true })}
      {text('phone', t.f.phone, { type: 'tel' })}
      {text('email', t.f.email, { required: true, type: 'email' })}
      <section className="apply-group" style={{ marginTop: 28 }}>
        <h2>{R.service}</h2>
        <Simulator lang={lang} apply />
        <MachineFields lang={lang} apply />
      </section>
      {/* The sheet the applicant will check on the re-submission form, as Suzue corrects (owner, 2026-12-24 "+++") */}
      {sheet && (
        <section className="review-fix-card">
          <h3>{R.cardTitle}</h3>
          <p className="small muted">{R.cardNote}</p>
          <SignPreview entries={{ ...entries, category: sim.category }} stored={sheet} base={base} waiting={R.cardWait} />
        </section>
      )}
      <label className="check">
        <input type="checkbox" name="need_doc" />
        <span>{R.needDoc}</span>
      </label>
      <label htmlFor="resub_note">{R.note}</label>
      <textarea id="resub_note" name="note" maxLength={1000} style={{ minHeight: 90 }} />
      <SubmitButton className="btn btn-outline-navy" confirm={R.confirm}>
        {R.send}
      </SubmitButton>
    </form>
  );
}

export default function ApplicationEdit({ id, lang, fields, sim, R, sheet = null, base = null }) {
  return (
    <SimProvider initial={sim} withCategory autoSave admin>
      <Fields id={id} lang={lang} fields={fields} R={R} sheet={sheet} base={base} />
    </SimProvider>
  );
}
