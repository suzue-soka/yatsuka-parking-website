'use client';

import { useState } from 'react';

const EMAIL_PATTERN = '[^\\s@]+@[^\\s@]+\\.[^\\s@]+';

// Optional address for invoices (Jose 2026-12-22): a check box, and the address field only while it is ticked.
// Ticked: invoice emails go to this address only. Unticked: the field is not sent, invoices go to the contact email.
// Used in the application form (/partners) and on the shop's company page (/portal/company).
export default function InvoiceEmailField({ t, defaultValue = '', onChange }) {
  const [on, setOn] = useState(Boolean(defaultValue));
  return (
    <div className="invoice-email">
      <label className="check">
        <input
          type="checkbox"
          name="invoice_other"
          checked={on}
          onChange={(e) => {
            setOn(e.target.checked);
            onChange?.();
          }}
        />
        <span>{t.invoiceOther}</span>
      </label>
      {on && (
        <div className="invoice-email-field">
          <label htmlFor="invoice_email">{t.invoiceEmail}</label>
          <input
            id="invoice_email"
            name="invoice_email"
            type="email"
            required
            pattern={EMAIL_PATTERN}
            maxLength={200}
            autoComplete="email"
            defaultValue={defaultValue}
            aria-describedby="invoice_email-hint"
            onInput={onChange}
          />
          <p id="invoice_email-hint" className="small muted">{t.invoiceHint}</p>
        </div>
      )}
    </div>
  );
}
