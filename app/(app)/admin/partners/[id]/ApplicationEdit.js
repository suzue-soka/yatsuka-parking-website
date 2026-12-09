'use client';

// Suzue's correction of an application (owner, 2026-12-09): the same fields and simulator as the shop's
// form, filled in with what the shop sent. Sending emails the corrections and a re-submission link; the
// application itself changes only when the shop re-submits.
import { SimProvider, Simulator, MachineFields, SavedFields, useSim } from '@/components/PartnerSim';
import { CategoryField } from '@/components/SimScene';
import SubmitButton from '@/components/SubmitButton';
import { programText } from '@/lib/content/program';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';
import { requestResubmission } from '../../actions';

function Row({ id, label, children }) {
  return (
    <div className="apply-row">
      <label htmlFor={id}>{label}</label>
      {children}
    </div>
  );
}

function Fields({ id, lang, fields, R }) {
  const t = programText(lang);
  const v = applyValuesText(lang, 'apply');
  const c = getContent(lang);
  const sim = useSim();
  const text = (name, label, extra = {}) => (
    <Row id={`edit_${name}`} label={label}>
      <input id={`edit_${name}`} name={name} defaultValue={fields[name]} maxLength={name === 'address' || name === 'website' ? 300 : 200} {...extra} />
    </Row>
  );
  return (
    <form action={requestResubmission} className="form apply-form">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="category" value={sim.category} />
      <SavedFields />
      {text('company', t.f.company, { required: true })}
      <CategoryField lang={lang} label={t.f.category} choose={t.choose} options={t.categories} required={t.required} />
      {text('representative', t.f.representative, { required: true })}
      {text('address', t.f.address, { required: true })}
      {text('public_phone', t.f.publicPhone, { required: true, type: 'tel' })}
      {text('website', t.f.website)}
      {text('contact', t.f.contact, { required: true })}
      {text('phone', t.f.phone, { type: 'tel' })}
      {text('email', t.f.email, { required: true, type: 'email' })}
      <Row id="edit_paper_roll" label={v.paperLabel}>
        <select id="edit_paper_roll" name="paper_roll" required defaultValue={fields.paper_roll}>
          <option value="" disabled>
            {v.paperChoose}
          </option>
          {c.validator.paper.items.map((x, i) => (
            <option key={x.name} value={i}>
              {x.name} {x.price}
            </option>
          ))}
        </select>
      </Row>
      <section className="apply-group" style={{ marginTop: 28 }}>
        <h2>{R.service}</h2>
        <Simulator lang={lang} machines={false} apply />
        <MachineFields lang={lang} apply />
      </section>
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

export default function ApplicationEdit({ id, lang, fields, sim, R }) {
  return (
    <SimProvider initial={sim} withCategory autoSave>
      <Fields id={id} lang={lang} fields={fields} R={R} />
    </SimProvider>
  );
}
