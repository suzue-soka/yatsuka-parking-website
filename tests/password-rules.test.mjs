import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tooShort, passwordErrorText } from '../lib/password-rules.js';

test('only the length is checked', () => {
  assert.equal(tooShort('sakura-neko'), true);
  assert.equal(tooShort('sakura-nekok'), false);
  assert.equal(tooShort('111111111111'), false);
});

test('refusals give the real reason', () => {
  const t = { weak: 'W', pwned: 'P', same: 'S', noSession: 'N', failed: 'F' };
  assert.equal(passwordErrorText(t, null), null);
  assert.equal(passwordErrorText(t, { code: 'weak_password', reasons: ['characters'] }), 'W');
  assert.equal(passwordErrorText(t, { code: 'weak_password', reasons: ['pwned'] }), 'P');
  assert.equal(passwordErrorText(t, { code: 'same_password' }), 'S');
  assert.equal(passwordErrorText(t, { message: 'Auth session missing!' }), 'N');
  assert.equal(passwordErrorText(t, { code: 'unexpected_failure' }), 'F (unexpected_failure)');
});

test('invitation end time is written in Japan time', async () => {
  const { inviteUntilText } = await import('../lib/partner-invite.js');
  const d = new Date('2026-12-29T20:56:00Z');
  assert.equal(inviteUntilText('ja', d), '2026年12月30日 05:56');
  assert.equal(inviteUntilText('en', d), '2026-12-30 05:56 (Japan time)');
});
