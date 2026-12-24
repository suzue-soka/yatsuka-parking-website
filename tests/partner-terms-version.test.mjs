import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { PARTNER_TERMS } from '../lib/content/partner-terms.js';

// Each application saves PARTNER_TERMS.version (関先生 FAX 2026-12-17). When the 約款 text changes,
// set a new version and put the new hash here, so two different texts never share one version.
const PINNED = { '2026-12-16': '7f1e3be8b84b5edc', '2026-12-24': 'c3ba1c756ee34840' };

test('the 約款 text matches its version', () => {
  const { version, ...text } = PARTNER_TERMS;
  const hash = createHash('sha256').update(JSON.stringify(text)).digest('hex').slice(0, 16);
  assert.equal(PINNED[version], hash, `約款 text changed: set a new version in lib/content/partner-terms.js and pin '${hash}' here`);
});
