'use client';

import { useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { useLang } from '@/components/LangProvider';

export const PENDING = { ja: '処理中…', en: 'Processing…', zh: '处理中…' };
const ASK = {
  ja: '戻る',
  en: 'Go back',
  zh: '返回',
};

// Submit button that shows "処理中…" with a spinner and cannot be clicked again while the
// form is being sent, so an action (e.g. an invitation email) runs only once.
// With `confirm`, the first click asks on the page itself (browser pop-ups are blocked in
// some browsers, including in-app browsers), and only the second button, named after the action, sends the
// form. "戻る" is selected first and Escape does the same. Enter in a field of the form never sends it: the
// disabled submit button (NoEnter) is the form's default button, also before the page's script has loaded.
// With `require` (a field name) and `requireMsg`, the button first checks that field is filled in and
// otherwise shows `requireMsg` right under the button and focuses the field (e.g. the write-off note).
// First submit button of the form, disabled: browsers then ignore Enter in the form's fields.
export const NoEnter = () => <button type="submit" disabled hidden aria-hidden="true" tabIndex={-1} />;

export default function SubmitButton({ children, className = 'btn btn-primary', confirm, require, requireMsg, ...props }) {
  const { pending } = useFormStatus();
  const lang = useLang();
  const [asking, setAsking] = useState(false);
  const [missing, setMissing] = useState(false);
  const openRef = useRef(null);
  const wasAsking = useRef(false);
  // Back from the question: the keyboard returns to the button that asked it.
  useEffect(() => {
    if (wasAsking.current && !asking) openRef.current?.focus();
    wasAsking.current = asking;
  }, [asking]);

  // Returns true when the required field is empty (and shows the message).
  const checkRequired = (e) => {
    if (!require) return false;
    const field = e.currentTarget.form?.elements?.namedItem(require);
    if (field && !String(field.value || '').trim()) {
      setMissing(true);
      field.focus();
      return true;
    }
    setMissing(false);
    return false;
  };
  const missingNote = missing && requireMsg ? (
    <p className="alert is-error small" role="alert" style={{ margin: '6px 0 0', flex: '1 1 100%' }}>
      {requireMsg}
    </p>
  ) : null;

  if (pending) {
    return (
      <button type="button" className={`${className} is-pending`} disabled aria-busy="true">
        <span className="spinner" aria-hidden="true" />
        {PENDING[lang] || PENDING.ja}
      </button>
    );
  }

  if (confirm && !asking) {
    return (
      <>
        <NoEnter />
        <button
          type="button"
          ref={openRef}
          className={className}
          onClick={(e) => {
            if (checkRequired(e)) return;
            if (!props.formNoValidate && e.currentTarget.form?.reportValidity() === false) return;
            setAsking(true);
          }}
        >
          {children}
        </button>
        {missingNote}
      </>
    );
  }

  if (confirm && asking) {
    return (
      <div
        className="confirm-box"
        role="alertdialog"
        aria-label={typeof confirm === 'string' ? confirm : undefined}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            setAsking(false);
          }
        }}
      >
        <NoEnter />
        <p style={{ margin: '0 0 10px', fontWeight: 700 }}>{confirm}</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="submit" className={className.includes('btn-danger') ? 'btn btn-danger' : 'btn btn-primary'} {...props}>
            {children}
          </button>
          <button type="button" className="btn btn-line" autoFocus onClick={() => setAsking(false)}>
            {ASK[lang] || ASK.ja}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <button type="submit" className={className} {...props} onClick={(e) => checkRequired(e) && e.preventDefault()}>
        {children}
      </button>
      {missingNote}
    </>
  );
}
