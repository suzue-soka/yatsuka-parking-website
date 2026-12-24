'use client';

// A postcode field that fills the address field of the same form (owner, 2026-12-22): once 7 digits are
// typed (hyphen or not), prefecture, city and town go into the address when it is empty or still holds the
// last filled-in text; the user adds the street number. A hint under the field says the hyphen is optional.
import { useRef, useState } from 'react';
import { postcodeDigits, normalizePostcode } from '@/lib/postcode';

// `showBad` (application form, test 2026-12-23): the `bad` message is also written under the field once the user
// leaves it with a postcode that is not 7 digits, as the phone and email fields do.
// `replaceSaved` (Suzue's correction form; owner 2026-12-24: a new postcode did not change the address): a new
// postcode also replaces the address the form opened with; an address changed by hand is kept (Claude's choice)
export default function PostcodeInput({ id, name, addressName = 'address', hint, bad, showBad = false, replaceSaved = false, defaultValue = '', required = false, className, ...rest }) {
  const last = useRef({ digits: postcodeDigits(defaultValue), filled: '' });
  const [wrong, setWrong] = useState(false);
  const isWrong = (el) => Boolean(el.value.trim()) && !postcodeDigits(el.value);

  // `bad`: the message for a postcode that is not 7 digits (the field then blocks sending)
  const checkDigits = (el) => {
    if (bad) el.setCustomValidity(el.value.trim() && !postcodeDigits(el.value) ? bad : '');
  };

  const lookUp = async (el) => {
    checkDigits(el);
    const digits = postcodeDigits(el.value);
    if (!digits || digits === last.current.digits) return;
    last.current.digits = digits;
    try {
      const res = await fetch(`/api/postcode?code=${digits}`);
      const { address } = res.ok ? await res.json() : {};
      const field = el.form?.elements.namedItem(addressName);
      if (!address || !field || postcodeDigits(el.value) !== digits) return;
      const now = field.value.trim();
      const saved = replaceSaved && now === field.defaultValue.trim();
      if (now && now !== last.current.filled && !saved) return;
      field.value = address;
      last.current.filled = address;
      // Lets the form's own checks (step marks, kept entries) see the new value
      field.dispatchEvent(new Event('input', { bubbles: true }));
      field.focus();
      field.setSelectionRange?.(address.length, address.length);
    } catch {
      // No address: the user types it
    }
  };

  return (
    <>
      <input
        id={id}
        name={name}
        defaultValue={defaultValue}
        required={required}
        inputMode="numeric"
        autoComplete="postal-code"
        maxLength={10}
        className={className}
        aria-describedby={[showBad && wrong && `${id}-bad`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined}
        aria-invalid={(showBad && wrong) || undefined}
        onInput={(e) => {
          lookUp(e.currentTarget);
          if (wrong && !isWrong(e.currentTarget)) setWrong(false);
        }}
        onBlur={(e) => {
          const v = normalizePostcode(e.currentTarget.value);
          if (v && postcodeDigits(v)) e.currentTarget.value = v;
          if (showBad) setWrong(isWrong(e.currentTarget));
        }}
        {...rest}
      />
      {showBad && wrong && (
        <span id={`${id}-bad`} className="small simx-warn field-hint" role="alert">
          {bad}
        </span>
      )}
      {hint && (
        <span id={`${id}-hint`} className="small muted field-hint">
          {hint}
        </span>
      )}
    </>
  );
}
