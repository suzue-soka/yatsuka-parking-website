'use client';

import { useRef, useState, useTransition } from 'react';
import SubmitButton, { NoEnter } from '@/components/SubmitButton';
import { reversedButtons, shopsNotMatched, valueKey } from '@/lib/loaner-order';
import { loanerText } from '@/lib/content/loaners';

// Order form for Suzue's own loaners (owner, 2026-12-26). Each button field shows the Btn. ID it will get and,
// under it, the values the shops use, to pick with one tap; a number can still be typed. The whole-fee tick is
// only there when a shop uses it. A line under the machines names the shops this order cannot match (up to two
// loaners per shop). "Check the email" shows the exact email from the server first; only then can it be sent.
export default function LoanerOrderForm({ count, pairs, values, shops, defaults, lang, preview, send }) {
  const { order: O, errors } = loanerText(lang);
  const formRef = useRef(null);
  const blank = () => Array.from({ length: count }, () => ({ b1: '', b2: '', f1: false, f2: false }));
  const [m, setM] = useState(blank);
  const [mail, setMail] = useState(null);
  const [err, setErr] = useState(null);
  const [pending, start] = useTransition();
  const set = (i, patch) => {
    setMail(null);
    setM((list) => list.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  };
  const yen = (v) => (v === 'full' ? O.fullShort : O.yen(Number(v).toLocaleString('ja-JP')));
  const shopLabel = (s) => (s.pending ? O.pendingShop(s.name) : s.name);

  const chosen = m.map((x) => ({ b1: x.f1 ? 'full' : valueKey(x.b1), b2: x.f2 ? 'full' : valueKey(x.b2) }));
  const missing = shopsNotMatched(shops, chosen);
  const anyValue = chosen.some((x) => x.b1 || x.b2);

  const check = () => {
    setErr(null);
    const fd = new FormData(formRef.current);
    start(async () => {
      const r = await preview(fd);
      if (r?.err) setErr(r.err);
      else setMail(r);
    });
  };
  const errText = (code) => {
    const e = errors[code] || errors.other;
    return typeof e === 'function' ? e('') : e;
  };

  return (
    <form ref={formRef} action={send} className="form" onChange={() => setMail(null)}>
      <NoEnter />
      <input type="hidden" name="count" value={count} />
      {values.length > 0 && (
        <div className="small order-inuse">
          <strong>{O.inUse}</strong>
          <ul>
            {values.map((v) => (
              <li key={v.value}>
                <span className="nowrap">{yen(v.value)}</span>：{v.shops.map(shopLabel).join('、')}
              </li>
            ))}
          </ul>
        </div>
      )}
      {m.map((x, i) => {
        const first = pairs[i];
        return (
          <fieldset key={i} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend style={{ fontWeight: 700 }}>{O.machine(i + 1)}</legend>
            {[1, 2].map((b) => {
              const id = first ? first + b - 1 : null;
              const key = `b${b}`;
              const full = x[`f${b}`];
              return (
                <div className="btn-set" key={b}>
                  <div>
                    <label htmlFor={`o_m${i + 1}_b${b}`}>{id ? O.button(String(id).padStart(2, '0')) : O.buttonNoId}</label>
                    <input
                      id={`o_m${i + 1}_b${b}`}
                      name={`m${i + 1}_b${b}`}
                      type="number"
                      min={1}
                      step={1}
                      className="w-yen"
                      value={full ? '' : x[key]}
                      disabled={full}
                      onChange={(e) => set(i, { [key]: e.target.value })}
                    />
                  </div>
                  {values.length > 0 && (
                    <div className="chips" role="group" aria-label={O.pickLabel}>
                      {values.map((v) => {
                        const on = v.value === 'full' ? full : !full && valueKey(x[key]) === v.value;
                        return (
                          <button
                            key={v.value}
                            type="button"
                            className={`chip${on ? ' active' : ''}`}
                            aria-pressed={on}
                            onClick={() => set(i, v.value === 'full' ? { [`f${b}`]: !full } : { [key]: on ? '' : v.value, [`f${b}`]: false })}
                          >
                            {yen(v.value)}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {full && <input type="hidden" name={`m${i + 1}_b${b}_full`} value="on" />}
                </div>
              );
            })}
            {first && reversedButtons(chosen[i].b1, chosen[i].b2) && (
              <p className="small warn" role="status" style={{ margin: '6px 0 0' }}>
                {O.reversed(String(first).padStart(2, '0'), String(first + 1).padStart(2, '0'))}
              </p>
            )}
          </fieldset>
        );
      })}
      <p className="small muted" style={{ margin: 0 }}>
        {O.unusedHint}
      </p>
      {shops.length > 0 && anyValue && (
        <p className={`small${missing.length ? ' warn' : ''}`} style={{ margin: 0 }} aria-live="polite">
          {missing.length ? O.notMatched(missing.map(shopLabel).join('、')) : O.allMatched(shops.length)}
        </p>
      )}
      <label htmlFor="o_ticket">{O.ticketName}</label>
      <input id="o_ticket" name="ticket_name" type="text" maxLength={10} defaultValue={defaults.ticketName} />
      <label htmlFor="o_rep">{O.representative}</label>
      <input id="o_rep" name="representative" type="text" maxLength={100} defaultValue={defaults.representative} />
      <label htmlFor="o_contact">{O.contact}</label>
      <input id="o_contact" name="contact" type="text" maxLength={100} defaultValue={defaults.contact} />
      <label htmlFor="o_email">{O.email}</label>
      <input id="o_email" name="email" type="email" maxLength={200} defaultValue={defaults.email} />
      <p className="small muted" style={{ margin: 0 }}>
        {O.fixed}
      </p>
      {err && (
        <p className="alert is-error" role="alert">
          {errText(err)}
        </p>
      )}
      {!mail ? (
        <div>
          <button type="button" className="btn btn-primary" onClick={check} disabled={pending}>
            {pending ? O.checking : O.check}
          </button>
        </div>
      ) : (
        <div>
          <strong>{O.previewTitle}</strong>
          <pre className="mail-copy">{`To: ${mail.to}\nCc: ${mail.cc}\n${O.subject}：${mail.subject}\n\n${mail.text}`}</pre>
          <div className="order-actions">
            <SubmitButton className="btn btn-primary">{O.send}</SubmitButton>
            <button type="button" className="btn btn-outline-navy" onClick={() => setMail(null)}>
              {O.back}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
