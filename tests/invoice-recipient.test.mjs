import test from 'node:test';
import assert from 'node:assert/strict';
import { invoiceTo } from '../lib/invoice-recipient.js';

test('invoices go to one place: the other address when set, else the contact email', () => {
  assert.equal(invoiceTo({ email: 'shop@example.jp', invoice_email: 'tax@example.jp' }), 'tax@example.jp');
  assert.equal(invoiceTo({ email: 'shop@example.jp', invoice_email: null }), 'shop@example.jp');
  assert.equal(invoiceTo({ email: 'shop@example.jp', invoice_email: '  ' }), 'shop@example.jp');
  assert.equal(invoiceTo({ email: '', invoice_email: null }), null);
  assert.equal(invoiceTo(null), null);
});
