'use client';

import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { submitApplication } from '@/lib/actions/apply';
import { programText } from '@/lib/content/program';
import { CATEGORIES, DOC_KINDS } from '@/lib/program-data';
import { href } from '@/lib/i18n';
import { SavedFields, useSim } from '@/components/PartnerSim';
import { applyValuesText } from '@/lib/content/apply-values';
import { getContent } from '@/lib/content';

// One row: label on the left, field on the right (stacked on phones)
function Field({ id, label, req, t, children }) {
  return (
    <div className="apply-row">
      <label htmlFor={id}>
        {label} <span className="small muted">（{req ? t.required : t.optional}）</span>
      </label>
      {children}
    </div>
  );
}

// A numbered group of related fields (owner, 2026-12-03: groups with a reason, at most 5-6 items)
// `done` puts a check mark on the step's number (owner, 2026-12-05)
export function Group({ title, id, step, done, children }) {
  return (
    <section className={`apply-group${done ? ' is-done' : ''}`} id={id} data-step={step}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

// Step 1 ご利用内容 is complete once its settings are saved and unchanged since
export function ServiceGroup({ title, id, children }) {
  const sim = useSim();
  return (
    <Group title={title} id={id} done={Boolean(sim.saved) && !sim.dirty}>
      {children}
    </Group>
  );
}

export default function ApplyForm({ lang = 'ja' }) {
  const t = programText(lang);
  const c = getContent(lang);
  const v = applyValuesText(lang);
  const sim = useSim();
  // Step 1 ご利用内容 sits above, with the simulator; the form sends what was saved there (owner, 2026-12-04)
  const unsaved = !sim.saved || sim.dirty;
  const [state, action, pending] = useActionState(submitApplication.bind(null, lang), null);
  const [started, setStarted] = useState(0);
  useEffect(() => setStarted(Date.now()), []);
  // A step is complete when every required field in it is valid; the optional step 6 gets no mark
  const formRef = useRef(null);
  const [done, setDone] = useState({});
  const [fileName, setFileName] = useState('');
  const check = useCallback(() => {
    const next = {};
    formRef.current?.querySelectorAll('.apply-group[data-step]').forEach((g) => {
      const req = [...g.querySelectorAll('[required]')];
      next[g.dataset.step] = req.length > 0 && req.every((el) => el.checkValidity());
    });
    setDone((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  if (state?.ok) {
    return (
      <div className="card" role="status">
        <h2 style={{ marginTop: 0 }}>{t.doneTitle}</h2>
        <p style={{ marginBottom: 0 }}>{t.doneBody}</p>
      </div>
    );
  }

  const terms = t.agreeTerms(t.termsLink);
  const privacy = t.agreePrivacy(t.privacyLink);

  return (
    <form
      id="apply-form"
      className="form apply-form"
      ref={formRef}
      onInput={check}
      onChange={check}
      onSubmit={(e) => {
        // Submitted by hand (not the form action prop) so the entries stay if there is an error.
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(() => action(fd));
      }}
    >
      <input type="hidden" name="started" value={started} />
      <SavedFields />
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
        <input name="company_url" tabIndex={-1} autoComplete="off" />
      </div>

      <Group title={t.sections.business} step="business" done={done.business}>
        <Field id="company" label={t.f.company} req t={t}>
          <input id="company" name="company" required maxLength={200} autoComplete="organization" />
        </Field>
        <Field id="category" label={t.f.category} req t={t}>
          <select id="category" name="category" required defaultValue="">
            <option value="" disabled>
              {t.choose}
            </option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {t.categories[c]}
              </option>
            ))}
          </select>
        </Field>
        <Field id="representative" label={t.f.representative} req t={t}>
          <input id="representative" name="representative" required maxLength={200} />
        </Field>
        <Field id="address" label={t.f.address} req t={t}>
          <input id="address" name="address" required maxLength={300} autoComplete="street-address" />
        </Field>
        <Field id="website" label={t.f.website} t={t}>
          <input id="website" name="website" type="url" inputMode="url" maxLength={300} placeholder="https://" />
        </Field>
      </Group>

      <Group title={t.sections.contact} step="contact" done={done.contact}>
        <Field id="contact" label={t.f.contact} req t={t}>
          <input id="contact" name="contact" required maxLength={200} autoComplete="name" />
        </Field>
        <Field id="phone" label={t.f.phone} req t={t}>
          <input id="phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" />
        </Field>
        <Field id="email" label={t.f.email} req t={t}>
          <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" />
        </Field>
      </Group>

      <Group title={t.sections.document} step="document" done={done.document}>
        <div className="apply-row" role="radiogroup" aria-labelledby="doc_kind_label">
          <span id="doc_kind_label" className="apply-label">
            {t.f.docKind} <span className="small muted">（{t.required}）</span>
          </span>
          <div>
            {DOC_KINDS.map((k) => (
              <label key={k} className="check">
                <input type="radio" name="doc_kind" value={k} required />
                <span>{t.docKinds[k]}</span>
              </label>
            ))}
          </div>
        </div>
        <Field id="document" label={t.f.docFile} req t={t}>
          {/* Our own button, so it reads in the page's language and not the browser's (owner, 2026-12-05).
              The real input stays in place (required, keyboard focus), drawn invisible over the button. */}
          <div className="file-pick">
            <input
              id="document"
              name="document"
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              required
              onChange={(e) => setFileName(e.target.files?.[0]?.name || '')}
            />
            <span className="file-btn" aria-hidden="true">
              {t.f.fileChoose}
            </span>
            <span className="file-name" aria-hidden="true">
              {fileName || t.f.fileNone}
            </span>
          </div>
        </Field>
      </Group>

      <Group
        step="consent"
        done={done.consent}
        title={
          <>
            {t.sections.consent} <span className="small muted">（{t.required}）</span>
          </>
        }
      >
        <label className="check">
          <input type="checkbox" name="terms" required />
          <span>
            {terms[0]}
            <a href={href(lang, '/partners/terms')} target="_blank" rel="noopener">
              {terms[1]}
            </a>
            {terms[2]}
          </span>
        </label>
        <label className="check">
          <input type="checkbox" name="privacy" required />
          <span>
            {privacy[0]}
            <a href={href(lang, '/privacy')} target="_blank" rel="noopener">
              {privacy[1]}
            </a>
            {privacy[2]}
          </span>
        </label>
        <label className="check">
          <input type="checkbox" name="antisocial" required />
          <span>{t.antisocial}</span>
        </label>
      </Group>

      <Group title={t.sections.listing}>
        <label className="check">
          <input type="checkbox" name="permission_a" />
          <span>{t.permissionA}</span>
        </label>
        <label className="check">
          <input type="checkbox" name="permission_b" />
          <span>{t.permissionB}</span>
        </label>
        <p className="small muted">{t.listingNote}</p>
      </Group>

      {state?.error && (
        <p className="alert" role="alert">
          {t.errors[state.error] || t.errors.server}
          {state.code ? ` (${state.code})` : ''}
        </p>
      )}
      {unsaved && (
        <p className="alert" style={{ margin: 0 }}>
          {v.needSave} <a href="#step-service">{v.toSim}</a>
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={pending || !started || unsaved}>
        {pending ? t.sending : t.submit}
      </button>
    </form>
  );
}
