'use client';

// A postcode field that fills the address field of the same form (owner, 2026-12-22): once 7 digits are
// typed (hyphen or not), prefecture, city and town go into the address when it is empty or still holds the
// last filled-in text; the user adds the street number. A hint under the field says the hyphen is optional.
import { useRef } from 'react';
import { postcodeDigits, normalizePostcode } from '@/lib/postcode';

export default function PostcodeInput({ id, name, addressName = 'address', hint, bad, defaultValue = '', required = false, className, ...rest }) {
  const last = useRef({ digits: postcodeDigits(defaultValue), filled: '' });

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
      if (now && now !== last.current.filled) return;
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
        aria-describedby={hint ? `${id}-hint` : undefined}
        onInput={(e) => lookUp(e.currentTarget)}
        onBlur={(e) => {
          const v = normalizePostcode(e.currentTarget.value);
          if (v && postcodeDigits(v)) e.currentTarget.value = v;
        }}
        {...rest}
      />
      {hint && (
        <span id={`${id}-hint`} className="small muted field-hint">
          {hint}
        </span>
      )}
    </>
  );
}
