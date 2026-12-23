'use client';

import { useState } from 'react';

// Optional billing address in the application form (owner, 2026-12-24 JST): a check box, and the address field
// only while it is ticked. Ticked: this address is printed on invoices (partners.billing_address, kept at
// approval). Unticked: the field is not sent and invoices print the store's 所在地 as before.
// Same look as InvoiceEmailField.
export default function BillingAddressField({ t, defaultValue = '', onChange }) {
  const [on, setOn] = useState(Boolean(defaultValue));
  return (
    <div className="invoice-email">
      <label className="check">
        <input
          type="checkbox"
          name="billing_other"
          checked={on}
          onChange={(e) => {
            setOn(e.target.checked);
            onChange?.();
          }}
        />
        <span>{t.billingOther}</span>
      </label>
      {on && (
        <div className="invoice-email-field">
          <label htmlFor="billing_address">{t.billingAddress}</label>
          <input id="billing_address" name="billing_address" required maxLength={300} defaultValue={defaultValue} onInput={onChange} style={{ width: '100%' }} />
        </div>
      )}
    </div>
  );
}
