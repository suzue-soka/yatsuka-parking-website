'use client';

import { useState } from 'react';
import PostcodeInput from '@/components/PostcodeInput';
import AddressInput from '@/components/AddressInput';

// Optional billing address in the application form (owner, 2026-12-24 JST): a check box, and the address field
// only while it is ticked. Ticked: this address is printed on invoices (partners.billing_address, kept at
// approval). Unticked: the field is not sent and invoices print the store's 所在地 as before.
// Same look as InvoiceEmailField. Its own postcode fills the billing address like the store's (owner, 2026-12-24 JST).
// `changed` (re-submission form): the tag text when Suzue corrected it; `replaceSaved`: Suzue's correction form, where a
// new postcode always replaces the address (owner, 2026-12-24)
export default function BillingAddressField({ t, postcode, defaultValue = '', defaultPostcode = '', onChange, changed = null, replaceSaved = false }) {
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
        {changed && <span className="changed-tag">{changed}</span>}
      </label>
      {on && (
        <div className="invoice-email-field">
          <label htmlFor="billing_postal_code">{postcode.label}</label>
          <div>
            <PostcodeInput id="billing_postal_code" name="billing_postal_code" addressName="billing_address" required defaultValue={defaultPostcode} hint={postcode.hint} bad={postcode.bad} showBad replaceSaved={replaceSaved} />
          </div>
          <label htmlFor="billing_address">{t.billingAddress}</label>
          <AddressInput id="billing_address" name="billing_address" required maxLength={300} defaultValue={defaultValue} onInput={onChange} style={{ width: '100%' }} />
        </div>
      )}
    </div>
  );
}
