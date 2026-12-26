'use client';

import AddressInput from '@/components/AddressInput';

import { startTransition, useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { submitApplication, resubmitApplication } from '@/lib/actions/apply';
import { programText } from '@/lib/content/program';
import { DOC_KINDS, MAX_DOC_BYTES } from '@/lib/program-data';
import { href } from '@/lib/i18n';
import { Estimate, PatternValues, SavedFields, TicketSlot, useSim } from '@/components/PartnerSim';
import { CategoryField } from '@/components/SimScene';
import { applyValuesText } from '@/lib/content/apply-values';
import { FULL } from '@/lib/value-items';
import SignSheet, { SignTicket, ticketName } from '@/components/SignSheet';
import { parseRegNumber } from '@/lib/nta';
import InvoiceEmailField from '@/components/InvoiceEmailField';
import BillingAddressField from '@/components/BillingAddressField';
import PostcodeInput from '@/components/PostcodeInput';
import { postcodeText } from '@/lib/postcode';

// Logos up to 2 MB, as in the portal (lib/partner-logos.js)
const LOGO_MAX_BYTES = 2 * 1024 * 1024;
const LOGO_SIDE = 800;
// A logo larger than 800 px or 300 KB is redrawn at most 800 px wide or high (PNG keeps transparency)
async function shrinkLogo(file) {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, LOGO_SIDE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= 300 * 1024) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.png', { type: 'image/png' });
  } catch {
    return file;
  }
}

// The notice by the apply button takes the shop to the step (its title in view) and puts the cursor in the
// first field still to fill in (owner, 2026-12-15)
function jump(e) {
  const id = e.currentTarget.getAttribute('href').slice(1);
  const el = document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  if (el.matches('input, select, textarea')) {
    el.focus();
    return;
  }
  el.scrollIntoView({ block: 'start', behavior: 'instant' });
  const field = el.querySelector('input:invalid, select:invalid, textarea:invalid');
  if (!field) return;
  const r = field.getBoundingClientRect();
  field.focus({ preventScroll: r.top >= 0 && r.bottom <= window.innerHeight });
}

// Entries kept in the tab until the application is sent (see the effect below)
const KEEP_KEY = 'apply-form';
const KEEP_FIELDS = ['store', 'company', 'representative', 'postal_code', 'address', 'public_phone', 'website', 'contact', 'phone', 'email'];
const SIGN_KEY = 'apply-sign';
// Numbers of the required steps as the form shows them: step 6 (listing) is optional; the paper rolls are
// part of step 1 since the equipment cart (owner, 2026-12-10)
const STEP_NUMBERS = [1, 2, 3, 4, 5];
// Document types the server accepts (lib/actions/apply.js sniffs the file's first bytes for these)
const DOC_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
// The email check the server makes (lib/actions/apply.js), so an address it would refuse leaves the step open
const EMAIL_PATTERN = '[^\\s@]+@[^\\s@]+\\.[^\\s@]+';

// A phone number: digits (half or full width) with hyphens, spaces, brackets or +, 10 to 12 digits in all
// (audit, 2026-12-16: letters were accepted). An empty optional field is fine.
const phoneBad = (value) => {
  const v = String(value || '').trim();
  if (!v) return false;
  if (!/^[0-9０-９+＋()（）\-‐－―ー\s　]+$/.test(v)) return true;
  const n = v.replace(/[^0-9０-９]/g, '').length;
  return n < 10 || n > 12;
};

// One row: label on the left, field on the right (stacked on phones). `changed` marks a value Suzue
// corrected, on the re-submission form (owner, 2026-12-09)
// Card design comment: at most 200 characters, with a counter (owner, 2026-12-22)
const COMMENT_MAX = 200;

function Field({ id, label, req, t, changed, children }) {
  return (
    <div className={`apply-row${changed ? ' is-changed' : ''}`}>
      <label htmlFor={id}>
        {label} <span className="small muted">{t.paren(req ? t.required : t.optional)}</span>
        {changed && <span className="changed-tag">{t.resub.changed}</span>}
      </label>
      {children}
    </div>
  );
}

// A numbered group of related fields (owner, 2026-12-03: groups with a reason, at most 5-6 items)
// `done` puts a check mark on the step's number (owner, 2026-12-05)
export function Group({ title, id, step, done, changed, children }) {
  return (
    <section className={`apply-group${done ? ' is-done' : ''}${changed ? ' is-changed' : ''}`} id={id || (step ? `step-${step}` : undefined)} data-step={step}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

// Step 2 ご利用内容 is complete once its settings are saved and unchanged since. `changed` (re-submission,
// owner 2026-12-09) marks settings Suzue corrected
export function ServiceGroup({ title, id, changed, changedLabel, children }) {
  const sim = useSim();
  return (
    <Group
      title={
        changed ? (
          <>
            {title} <span className="changed-tag">{changedLabel}</span>
          </>
        ) : (
          title
        )
      }
      id={id}
      done={Boolean(sim.saved) && !sim.dirty && sim.canSave}
      changed={changed}
    >
      {children}
    </Group>
  );
}

// `resubmit` (owner, 2026-12-09): the shop's own application opened from Suzue's link, filled in with Suzue's
// corrections: { token, fields, changed: [field names], needDoc, hasDoc }. Nothing is kept in the tab then.
export default function ApplyForm({ lang = 'ja', service = null, resubmit = null }) {
  const pre = resubmit?.fields || {};
  const ch = (k) => Boolean(resubmit?.changed?.includes(k));
  const t = programText(lang);
  const P = postcodeText(lang);
  const v = applyValuesText(lang, 'apply');
  const sim = useSim();
  const { setShop } = sim;
  // Step 2 ご利用内容 holds the simulator; the form sends what was saved there (owner, 2026-12-04)
  const [state, action, pending] = useActionState(resubmit ? resubmitApplication.bind(null, lang, resubmit.token) : submitApplication.bind(null, lang), null);
  const [started, setStarted] = useState(0);
  useEffect(() => setStarted(Date.now()), []);
  // One token per opened form: the server saves at most one application per token (owner, 2026-12-09)
  const [formToken, setFormToken] = useState('');
  useEffect(() => setFormToken(crypto.randomUUID()), []);
  // A step is complete when every required field in it is valid; the optional step 6 gets no mark
  const formRef = useRef(null);
  const [done, setDone] = useState({});
  const [fileName, setFileName] = useState('');
  // 'type' or 'size': the message says which (audit, 2026-12-16)
  const [fileErr, setFileErr] = useState(null);
  // The number field asks for the 法人番号 or the invoice number, after the kind of document (owner, 2026-12-07)
  const [docKind, setDocKind] = useState(pre.doc_kind || '');
  // The proof document is required, except on a re-submission that keeps the one already sent
  const docRequired = !resubmit || Boolean(resubmit.needDoc) || !resubmit.hasDoc;
  // The number is checked as the server checks it (digits and check digit); a wrong one leaves step 4 open
  const [regBad, setRegBad] = useState(false);
  // Named at the field once the shop leaves it, as the email and phone numbers (owner, 2026-12-16)
  const [regShown, setRegShown] = useState(false);
  const checkReg = (el) => {
    const bad = Boolean(parseRegNumber(el.value, docKind === 'registry')?.error);
    el.setCustomValidity(bad ? t.errors.regNumber : '');
    setRegBad(bad);
  };
  // An email address that is not complete is named at the field once the shop leaves it
  const [emailBad, setEmailBad] = useState(false);
  const checkEmail = (el) => setEmailBad(Boolean(el.value) && !el.validity.valid);
  // Phone numbers: the step stays open while one is wrong; the message shows once the shop leaves the field
  const [phoneShown, setPhoneShown] = useState({});
  const [phoneWrong, setPhoneWrong] = useState({});
  const checkPhones = () => {
    const form = formRef.current;
    if (!form) return;
    const next = {};
    for (const k of ['public_phone', 'phone']) {
      const el = form.elements.namedItem(k);
      next[k] = Boolean(el) && phoneBad(el.value);
      if (el) el.setCustomValidity(next[k] ? t.errors.phone : '');
    }
    setPhoneWrong((prev) => (prev.public_phone === next.public_phone && prev.phone === next.phone ? prev : next));
  };
  const phoneErr = (k) => Boolean(phoneShown[k] && phoneWrong[k]);
  const showPhone = (e) => setPhoneShown((p) => ({ ...p, [e.target.name]: true }));
  // Review before sending (audit, 2026-12-16): the button opens a summary; the application leaves only from it
  const dialogRef = useRef(null);
  const [review, setReview] = useState({ shop: '', email: '' });
  // Optional logo in step 6 (owner, 2026-12-07): shown on the sheet preview and in the drawing
  const [logo, setLogo] = useState(null);
  const [logoName, setLogoName] = useState('');
  const [logoBad, setLogoBad] = useState(false);
  const logoRef = useRef(null);
  // Step 3 business phone: ticked by default, it mirrors the step 2 phone for customers; typing a
  // different number unticks it (owner, 2026-12-07)
  const [samePhone, setSamePhone] = useState(!resubmit || !pre.phone || pre.phone === pre.public_phone);
  const syncPhone = (e) => {
    const form = formRef.current;
    if (!form) return;
    const pub = form.elements.namedItem('public_phone');
    const biz = form.elements.namedItem('phone');
    if (e.target === pub && samePhone) biz.value = pub.value;
    if (e.target === biz) setSamePhone(biz.value === pub.value);
  };
  // What the confirmation shows after sending: time, shop name, email
  const [sent, setSent] = useState(null);
  const doneRef = useRef(null);
  // Entries the information sheet is proposed from, and the shop's own changes to its text (owner, 2026-12-07)
  const [entries, setEntries] = useState({});
  // A re-submission starts from the ticket name the shop sent (owner, 2026-12-11) and its own text on the card
  // (owner, 2026-12-25, lib/sign-restore.js)
  const [signEdits, setSignEdits] = useState(
    resubmit ? { ...(resubmit.signEdits || {}), ...(pre.ticket_name ? { ticket: pre.ticket_name } : {}), ...(pre.sign_comment ? { comment: pre.sign_comment } : {}) } : {},
  );
  // A ticket name cut to 10 characters must be confirmed (owner, 2026-12-16); the tick holds the name it was
  // given for, so a change of store name asks again
  const [ticketOk, setTicketOk] = useState(null);
  // Step 6 car park sign box: a hotel then answers its guests' parking (free, or paid with the price per night)
  // before sending, and the notice by the button says so (test 2026-12-23)
  const [wantSign, setWantSign] = useState(Boolean(pre.permission_b));
  const readEntries = useCallback(() => {
    const form = formRef.current;
    if (!form) return;
    const fd = new FormData(form);
    const next = Object.fromEntries(['store', 'address', 'public_phone', 'website'].map((k) => [k, String(fd.get(k) || '').trim()]));
    setEntries((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    // What the drawing shows from these steps (owner, 2026-12-07): the name on the sign, a pin for the address,
    // the telephone burst once a phone number is valid, the envelope once the email address is valid
    const ok = (k) => {
      const el = form.elements.namedItem(k);
      return Boolean(el && 'value' in el && el.value.trim() && el.checkValidity());
    };
    const phoneOk = (k) => ok(k) && form.elements.namedItem(k).value.replace(/\D/g, '').length >= 10;
    const shop = { name: String(fd.get('store') || '').trim(), address: ok('address'), phone: phoneOk('public_phone') || phoneOk('phone'), email: ok('email'), logo: logoRef.current };
    setShop((prev) => (JSON.stringify(prev) === JSON.stringify(shop) ? prev : shop));
  }, [setShop]);
  const check = useCallback(() => {
    const next = {};
    formRef.current?.querySelectorAll('.apply-group[data-step]').forEach((g) => {
      // Every field of the step must be valid, the optional ones too (an optional number typed wrong is refused
      // by the server, owner 2026-12-08), and a step needs at least one required field
      const req = [...g.querySelectorAll('[required]')];
      const all = [...g.querySelectorAll('input, select, textarea')];
      next[g.dataset.step] = req.length > 0 && all.every((el) => el.checkValidity());
    });
    setDone((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);

  // The kind of document decides how the number is checked: check the step again after it changed
  useEffect(() => check(), [docKind, check]);
  // 業種 comes back from the tab after the other entries (the simulator restores it), so step 1 is checked
  // again when it changes; it was shown as not filled in after a reload (audit, 2026-12-16)
  useEffect(() => check(), [sim.category, check]);

  // The typed entries stay in this tab, so a reload does not empty the form (owner, 2026-12-06).
  // Not kept: the document file (a browser cannot) and the agreement ticks (given again on purpose).
  useEffect(() => {
    if (resubmit) {
      check();
      readEntries();
      return;
    }
    try {
      const kept = JSON.parse(window.sessionStorage.getItem(KEEP_KEY) || 'null');
      const form = formRef.current;
      if (kept && form) {
        for (const k of KEEP_FIELDS) {
          const el = form.elements.namedItem(k);
          if (el && typeof kept[k] === 'string' && 'value' in el && !el.value) el.value = kept[k];
        }
        if (kept.phone && kept.phone !== kept.public_phone) setSamePhone(false);
        checkEmail(form.elements.namedItem('email'));
        checkPhones();
        check();
      }
      const sign = JSON.parse(window.sessionStorage.getItem(SIGN_KEY) || 'null');
      if (sign && typeof sign === 'object') setSignEdits(sign);
    } catch {
      // Unreadable or blocked storage: start empty
    }
    readEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [check, readEntries]);
  useEffect(() => {
    if (resubmit) return;
    try {
      window.sessionStorage.setItem(SIGN_KEY, JSON.stringify(signEdits));
    } catch {
      // Storage full or blocked: the form still works
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signEdits]);
  const keep = () => {
    if (resubmit) return;
    try {
      const fd = new FormData(formRef.current);
      window.sessionStorage.setItem(KEEP_KEY, JSON.stringify(Object.fromEntries(KEEP_FIELDS.map((k) => [k, String(fd.get(k) || '')]))));
    } catch {
      // Storage full or blocked: the form still works
    }
  };
  useEffect(() => {
    if (!state?.ok) return;
    try {
      window.sessionStorage.removeItem(KEEP_KEY);
      window.sessionStorage.removeItem(SIGN_KEY);
    } catch {
      // nothing to forget
    }
    sim.forget();
    // The page shows the confirmation, not the place where the long form ended (owner, 2026-12-08);
    // centred, so the drawing strip that stays at the top on phones does not cover it
    doneRef.current?.scrollIntoView({ block: 'center' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state?.ok]);

  if (state?.ok) {
    // Confirmation with what was received and what happens next (owner, 2026-12-07)
    return (
      <div className="card apply-done" role="status" ref={doneRef}>
        <h2>
          <span className="apply-done-mark" aria-hidden="true">✓</span> {resubmit ? t.resub.doneTitle : t.doneTitle}
        </h2>
        {sent && (
          <dl>
            <dt>{t.doneAt}</dt>
            <dd className="num">{sent.at}</dd>
            <dt>{t.f.store}</dt>
            <dd>{sent.shop}</dd>
            <dt>{t.f.email}</dt>
            <dd>{sent.email}</dd>
          </dl>
        )}
        <p>{resubmit ? t.resub.doneBody : t.doneBody}</p>
      </div>
    );
  }

  // Required steps in order; each title gets its ✓ when done (owner, 2026-12-05)
  const ticket = ticketName(entries, signEdits);
  const ticketWaits = ticket.cut && ticketOk !== ticket.name;
  const serviceDone = Boolean(sim.saved) && !sim.dirty && sim.canSave && sim.paper.some((q) => q > 0);
  const stepsDone = [done.business, serviceDone && !ticketWaits, done.contact, done.document, done.consent].map(Boolean);
  // One notice by the apply button names the first unfinished required step, with a link to it; the button
  // stays grey until every required step is done (owner, 2026-12-08: no progress strip at the top)
  const STEP_IDS = ['step-business', 'step-service', 'step-contact', 'step-document', 'step-consent'];
  const STEP_TITLES = [t.sections.business, t.sections.service, t.sections.contact, t.sections.document, t.sections.consent];
  const firstOpen = stepsDone.indexOf(false);
  const stayMissing = wantSign && sim.category === 'hotel' && (!sim.guestFee || (sim.guestFee === 'paid' && !sim.guestNight));
  const blocked = !started || firstOpen >= 0 || stayMissing;

  const terms = t.agreeTerms(t.termsLink);
  const privacy = t.agreePrivacy(t.privacyLink);
  const staffNote = t.staffNote(sim.category);

  // Sent by hand (not the form action prop) so the entries stay if there is an error
  const send = () => {
    const form = formRef.current;
    dialogRef.current?.close();
    if (!form || blocked || pending) return;
    const fd = new FormData(form);
    setSent({ at: new Date().toLocaleString(lang === 'ja' ? 'ja-JP' : lang === 'zh' ? 'zh-CN' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }), shop: String(fd.get('store') || ''), email: String(fd.get('email') || '') });
    startTransition(() => action(fd));
  };

  return (
    <form
      id="apply-form"
      className="form apply-form"
      ref={formRef}
      // A menu (select) is handled on change only: redrawing on its input event, before React has read the
      // new choice, put a controlled menu back to its old value (業種 could not be chosen when it completed
      // step 1; found 2026-12-08)
      onInput={(e) => { if (e.target.tagName === 'SELECT') return; syncPhone(e); checkPhones(); check(); keep(); readEntries(); }}
      onChange={() => { checkPhones(); check(); keep(); readEntries(); }}
      onSubmit={(e) => {
        // The button opens the review; the application is sent from there (send)
        e.preventDefault();
        if (pending) return;
        const fd = new FormData(e.currentTarget);
        setReview({ shop: String(fd.get('store') || ''), email: String(fd.get('email') || '') });
        dialogRef.current?.showModal();
      }}
    >
      <input type="hidden" name="started" value={started} />
      <input type="hidden" name="form_token" value={formToken} />
      <SavedFields />
      {/* 業種 is chosen in step 1 after the store name (owner, 2026-12-07) */}
      <input type="hidden" name="category" value={sim.category} />
      <div aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }}>
        <input name="hp_x7" tabIndex={-1} autoComplete="new-password" aria-hidden="true" />
      </div>

      <Group title={t.sections.business} step="business" done={done.business}>
        {/* Store name first, its own box (owner, 2026-12-24 "+++": a shop found 会社名・店舗名 unclear) */}
        <Field id="store" label={t.f.store} req t={t} changed={ch('store')}>
          <input id="store" name="store" required maxLength={200} defaultValue={pre.store} />
        </Field>
        {/* 業種 second, so the drawing shows the shop's kind of business early (owner, 2026-12-07) */}
        <CategoryField lang={lang} label={t.f.category} choose={t.choose} options={t.categories} required={t.required} changed={ch('category') ? t.resub.changed : null} chips />
        {/* Postcode on its own; 7 digits fill in the address (owner, 2026-12-22) */}
        <Field id="postal_code" label={P.label} req t={t} changed={ch('postal_code')}>
          <div>
            <PostcodeInput id="postal_code" name="postal_code" required defaultValue={pre.postal_code} hint={P.hint} bad={P.bad} showBad />
          </div>
        </Field>
        <Field id="address" label={t.f.address} req t={t} changed={ch('address')}>
          <div>
            <AddressInput id="address" name="address" required maxLength={300} autoComplete="street-address" defaultValue={pre.address} aria-describedby="address-hint" style={{ width: '100%' }} />
            <p id="address-hint" className="small muted" style={{ margin: '4px 0 0' }}>{t.f.addressHint}</p>
          </div>
        </Field>
        {/* The number for the public, shown on the information sheet; the business number only if different (owner, 2026-12-07) */}
        <Field id="public_phone" label={t.f.publicPhone} req t={t} changed={ch('public_phone')}>
          <div>
            <input id="public_phone" name="public_phone" type="tel" required maxLength={30} autoComplete="tel" defaultValue={pre.public_phone} onBlur={showPhone} aria-invalid={phoneErr('public_phone') || undefined} aria-describedby={phoneErr('public_phone') ? 'public_phone-bad' : undefined} />
            {phoneErr('public_phone') && (
              <p id="public_phone-bad" className="small simx-warn" role="alert" style={{ margin: '4px 0 0' }}>
                {t.errors.phone}
              </p>
            )}
          </div>
        </Field>
        <Field id="website" label={t.f.website} t={t} changed={ch('website')}>
          <input id="website" name="website" type="text" inputMode="url" autoCapitalize="off" maxLength={300} placeholder="https://" defaultValue={pre.website} />
        </Field>
        {/* Company name and its representative after the store's fields (owner, 2026-12-24 "+++"); optional, a sole
            proprietor has no company name */}
        <Field id="company" label={t.f.company} t={t} changed={ch('company')}>
          <input id="company" name="company" maxLength={200} autoComplete="organization" defaultValue={pre.company} />
        </Field>
        <Field id="representative" label={t.f.representative} req t={t} changed={ch('representative')}>
          <input id="representative" name="representative" required maxLength={200} defaultValue={pre.representative} />
        </Field>
        {/* Billing address, optional (owner, 2026-12-24 JST): printed on invoices instead of 所在地; under 代表者名 (owner, 2026-12-24 "+++") */}
        <div className="apply-row">
          <span className="apply-spacer" aria-hidden="true" />
          <BillingAddressField t={t.f} postcode={P} defaultValue={pre.billing_address} defaultPostcode={pre.billing_postal_code} onChange={() => setTimeout(check)} changed={ch('billing_address') || ch('billing_postal_code') ? t.resub.changed : null} />
        </div>
      </Group>

      <TicketSlot.Provider
        value={<SignTicket lang={lang} entries={entries} edits={signEdits} setEdits={setSignEdits} confirmed={!ticketWaits} onConfirm={(on) => setTicketOk(on ? ticket.name : null)} />}
      >
        {service}
      </TicketSlot.Provider>

      <Group title={t.sections.contact} step="contact" done={done.contact}>
        <Field id="contact" label={t.f.contact} req t={t} changed={ch('contact')}>
          <input id="contact" name="contact" required maxLength={200} autoComplete="name" defaultValue={pre.contact} />
        </Field>
        <Field id="phone" label={t.f.phone} t={t} changed={ch('phone')}>
          <div>
          <div className="phone-same">
            <input id="phone" name="phone" type="tel" maxLength={30} defaultValue={pre.phone} onBlur={showPhone} aria-invalid={phoneErr('phone') || undefined} aria-describedby={phoneErr('phone') ? 'phone-bad' : undefined} />
            <label className="check">
              <input
                type="checkbox"
                checked={samePhone}
                onChange={(e) => {
                  const on = e.target.checked;
                  setSamePhone(on);
                  const form = formRef.current;
                  if (on && form) form.elements.namedItem('phone').value = form.elements.namedItem('public_phone').value;
                }}
              />
              <span>{t.f.samePhone}</span>
            </label>
          </div>
          {phoneErr('phone') && (
            <p id="phone-bad" className="small simx-warn" role="alert" style={{ margin: '4px 0 0' }}>
              {t.errors.phone}
            </p>
          )}
          </div>
        </Field>
        <Field id="email" label={t.f.email} req t={t} changed={ch('email')}>
          <div>
            <input
              id="email"
              name="email"
              type="email"
              required
              pattern={EMAIL_PATTERN}
              maxLength={200}
              autoComplete="email"
              defaultValue={pre.email}
              aria-invalid={emailBad || undefined}
              aria-describedby={emailBad ? 'email-bad' : undefined}
              onBlur={(e) => checkEmail(e.target)}
              onInput={(e) => emailBad && checkEmail(e.target)}
            />
            {emailBad && (
              <p id="email-bad" className="small simx-warn" role="alert" style={{ margin: '4px 0 0' }}>
                {t.errors.email}
              </p>
            )}
          </div>
        </Field>
        {/* Invoices to another address, optional (Jose 2026-12-22) */}
        <div className="apply-row">
          <span className="apply-spacer" aria-hidden="true" />
          <InvoiceEmailField t={t.f} defaultValue={pre.invoice_email} onChange={() => setTimeout(check)} />
        </div>
      </Group>

      <Group title={t.sections.document} step="document" done={done.document}>
        <div className="apply-row" role="radiogroup" aria-labelledby="doc_kind_label">
          <span id="doc_kind_label" className="apply-label">
            {t.f.docKind} <span className="small muted">{t.paren(t.required)}</span>
          </span>
          <div>
            {DOC_KINDS.map((k) => (
              <label key={k} className="check">
                <input type="radio" name="doc_kind" value={k} required defaultChecked={pre.doc_kind === k} onChange={() => setDocKind(k)} />
                <span>{t.docKinds[k]}</span>
              </label>
            ))}
          </div>
        </div>
        {/* Checked automatically on the National Tax Agency's public data (owner, 2026-12-07) */}
        {docKind && (
          <Field id="reg_number" label={docKind === 'registry' ? t.f.houjinNo : t.f.invoiceNo} t={t}>
            <div>
              <input
                id="reg_number"
                name="reg_number"
                onInput={(e) => checkReg(e.target)}
                onBlur={(e) => setRegShown(Boolean(e.target.value))}
                ref={(el) => el && checkReg(el)}
                aria-invalid={(regShown && regBad) || undefined}
                aria-describedby={regShown && regBad ? 'reg_number-bad' : undefined}
                inputMode="text"
                autoComplete="off"
                maxLength={20}
                defaultValue={pre.reg_number}
                style={{ maxWidth: 260 }}
                placeholder={docKind === 'registry' ? '1234567890123' : 'T1234567890123'}
              />
              {regShown && regBad && (
                <p id="reg_number-bad" className="small simx-warn" role="alert" style={{ margin: '4px 0 0' }}>
                  {t.errors.regNumber}
                </p>
              )}
              <p className="small muted" style={{ margin: '4px 0 0' }}>{docKind === 'registry' ? t.f.houjinNoHint : t.f.invoiceNoHint}</p>
            </div>
          </Field>
        )}
        <Field id="document" label={t.f.docFile} req={docRequired} t={t} changed={Boolean(resubmit?.needDoc)}>
          {/* Our own button, so it reads in the page's language and not the browser's (owner, 2026-12-05).
              The real input stays in place (required, keyboard focus), drawn invisible over the button. */}
          <div>
            <div className="file-pick">
              <input
                id="document"
                name="document"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                required={docRequired}
                onChange={(e) => {
                  // Over the limit: say so now, not after sending (owner, 2026-12-06)
                  const f = e.target.files?.[0];
                  const err = !f ? null : !DOC_TYPES.includes(f.type) ? 'type' : f.size > MAX_DOC_BYTES ? 'size' : null;
                  if (err) e.target.value = '';
                  setFileErr(err);
                  setFileName(err ? '' : f?.name || '');
                }}
              />
              <span className="file-btn" aria-hidden="true">
                {t.f.fileChoose}
              </span>
              <span className="file-name" aria-hidden="true">
                {fileName || t.f.fileNone}
              </span>
            </div>
            {fileErr && (
              <p className="small simx-warn" role="alert">
                {fileErr === 'type' ? t.errors.fileType : t.errors.fileSize}
              </p>
            )}
            {/* Re-submission: the document already sent stays unless Suzue asked for a new one (owner, 2026-12-09) */}
            {resubmit && (
              <p className="small muted" style={{ margin: '4px 0 0' }}>
                {resubmit.needDoc ? t.resub.docNeeded : docRequired ? null : t.resub.docKept}
              </p>
            )}
          </div>
        </Field>
      </Group>

      <Group
        step="consent"
        done={done.consent}
        title={
          <>
            {t.sections.consent} <span className="small muted">{t.paren(t.required)}</span>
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
        <p className="small muted check-note">
          {staffNote[0]}
          <a href={`${href(lang, '/')}#monthly`} target="_blank" rel="noopener">
            {staffNote[1]}
          </a>
          {staffNote[2]}
        </p>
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
          <input type="checkbox" name="permission_a" defaultChecked={Boolean(pre.permission_a)} />
          <span>{t.permissionA}</span>
        </label>
        <label className="check">
          <input type="checkbox" name="permission_b" defaultChecked={Boolean(pre.permission_b)} onChange={(e) => setWantSign(e.target.checked)} />
          <span>{t.permissionB}</span>
        </label>
        <SignSheet lang={lang} entries={{ ...entries, category: sim.category }} edits={signEdits} setEdits={setSignEdits} logo={logo} wanted={wantSign} />
        {/* Optional wishes about the card design, sent with the sheet (owner, 2026-12-22) */}
        <Field id="sign_comment" label={t.sign.commentLabel} t={t}>
          <div>
            <textarea id="sign_comment" name="sign_comment" rows={3} maxLength={COMMENT_MAX} value={signEdits.comment ?? ''} onChange={(e) => setSignEdits({ ...signEdits, comment: e.target.value })} placeholder={t.sign.commentHelp} aria-describedby="sign_comment_count" />
            <p id="sign_comment_count" className="small muted" style={{ margin: '4px 0 0', textAlign: 'right' }}>
              {t.sign.commentCount((signEdits.comment ?? '').length)}
            </p>
          </div>
        </Field>
        <p className="small muted" style={{ margin: '0 0 0 37px' }}>{t.signNote}</p>
        <Field id="logo" label={t.f.logo} t={t}>
          <div>
            <div className="file-pick">
              <input
                id="logo"
                name="logo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const input = e.target;
                  const f = input.files?.[0];
                  if (logoRef.current) URL.revokeObjectURL(logoRef.current);
                  logoRef.current = null;
                  const bad = Boolean(f) && (f.size > LOGO_MAX_BYTES || !['image/png', 'image/jpeg', 'image/webp'].includes(f.type));
                  if (!f || bad) {
                    if (bad) input.value = '';
                    setLogoBad(bad);
                    setLogo(null);
                    setLogoName('');
                    readEntries();
                    return;
                  }
                  // A large image is made smaller here, so the logo and the document fit in one sending
                  const small = await shrinkLogo(f);
                  if (small !== f && typeof DataTransfer !== 'undefined') {
                    const dt = new DataTransfer();
                    dt.items.add(small);
                    input.files = dt.files;
                  }
                  logoRef.current = URL.createObjectURL(small);
                  setLogoBad(false);
                  setLogo(logoRef.current);
                  setLogoName(f.name);
                  readEntries();
                }}
              />
              <span className="file-btn" aria-hidden="true">
                {t.f.fileChoose}
              </span>
              <span className="file-name" aria-hidden="true">
                {logoName || t.f.fileNone}
              </span>
            </div>
            <p className="small muted" style={{ margin: '6px 0 0' }}>
              {t.f.logoNote}
            </p>
            {logoBad && (
              <p className="small simx-warn" role="alert">
                {t.errors.logo}
              </p>
            )}
          </div>
        </Field>
        <p className="small muted">{t.listingNote}</p>
      </Group>


      {state?.error && (
        <p className="alert" role="alert">
          {t.errors[state.error] || t.errors.server}
          {state.code ? ` (${state.code})` : ''}
        </p>
      )}
      {/* How billing works and the main conditions in one card, above the estimate; both lists in the
          conditions' check-mark style; the machine order panel was removed (owner, 2026-12-10) */}
      <div className="card apply-rules">
        <h3>{t.billing.title}</h3>
        <ul className="validator-cond">
          {t.billing.items.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <h3>{t.conditionsTitle}</h3>
        <ul className="validator-cond">
          {t.conditions.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
        <p className="small" style={{ margin: '12px 0 0' }}>
          {/* A new tab, as in step 5: leaving the form would lose the attached file */}
          <a href={href(lang, '/partners/terms')} target="_blank" rel="noopener">
            {t.termsLink}
          </a>
        </p>
      </div>
      {firstOpen >= 0 && (
        <p className="alert" style={{ margin: 0 }}>
          {/* A number typed wrong in step 4 is named with the server's own message (owner, 2026-12-08) */}
          {regBad ? (
            <a href="#reg_number" onClick={jump}>{t.errors.regNumber}</a>
          ) : emailBad && STEP_IDS[firstOpen] === 'step-contact' ? (
            <a href="#email" onClick={jump}>{t.errors.email}</a>
          ) : serviceDone && ticketWaits && STEP_IDS[firstOpen] === 'step-service' ? (
            <a href="#ticket_ok" onClick={jump}>{t.sign.ticketMissing}</a>
          ) : phoneWrong.public_phone && STEP_IDS[firstOpen] === 'step-business' ? (
            <a href="#public_phone" onClick={jump}>{t.errors.phone}</a>
          ) : phoneWrong.phone && STEP_IDS[firstOpen] === 'step-contact' ? (
            <a href="#phone" onClick={jump}>{t.errors.phone}</a>
          ) : (
            <a href={`#${STEP_IDS[firstOpen]}`} onClick={jump}>{t.missing(STEP_NUMBERS[firstOpen], STEP_TITLES[firstOpen])}</a>
          )}
        </p>
      )}
      {firstOpen < 0 && stayMissing && (
        <p className="alert" style={{ margin: 0 }}>
          <a href="#sign-stay" onClick={jump}>{t.sign.stayMissing}</a>
        </p>
      )}
      {/* Grey whenever the application cannot be sent (owner, 2026-12-08); orange while sending */}
      <button className={`btn btn-primary${blocked && !pending ? ' is-off' : ''}`} type="submit" disabled={pending || blocked}>
        {pending ? t.sending : resubmit ? t.resub.submit : t.submit}
      </button>
      {/* Review before sending (audit, 2026-12-16): who applies, and what is paid once and each month */}
      <dialog className="apply-confirm" ref={dialogRef} aria-labelledby="apply-confirm-title">
        <h2 id="apply-confirm-title">{t.confirm.title}</h2>
        <dl className="apply-confirm-who">
          <dt>{t.f.store}</dt>
          <dd>{review.shop}</dd>
          <dt>{t.f.email}</dt>
          <dd>{review.email}</dd>
          {/* What the machine prints, checked once more before sending (owner, 2026-12-16) */}
          <dt>{t.sign.ticketName}</dt>
          <dd>{ticket.name}</dd>
        </dl>
        <PatternValues lang={lang} />
        {sim.estimate != null && <Estimate lang={lang} />}
        <div className="apply-confirm-actions">
          <button type="button" className="btn btn-line" onClick={() => dialogRef.current?.close()}>
            {t.confirm.back}
          </button>
          <button type="button" className="btn btn-primary" onClick={send} disabled={pending || blocked}>
            {resubmit ? t.resub.submit : t.confirm.send}
          </button>
        </div>
      </dialog>
    </form>
  );
}
