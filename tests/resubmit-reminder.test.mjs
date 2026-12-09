import test from 'node:test';
import assert from 'node:assert/strict';
import { reminderDue, untilText } from '../lib/resubmit-dates.js';
import { resubmitReminderMail } from '../lib/content/mail.js';

test('reminder is due from 5 working days before the last day until the last day', () => {
  // 2026-12-21 (Mon) is the last day; 5 working days before = 2026-12-14 (Mon)
  assert.equal(reminderDue('2026-12-11', '2026-12-21'), false);
  assert.equal(reminderDue('2026-12-14', '2026-12-21'), true);
  assert.equal(reminderDue('2026-12-21', '2026-12-21'), true);
  assert.equal(reminderDue('2026-12-22', '2026-12-21'), false);
  assert.equal(reminderDue('2026-12-14', null), false);
});

test('reminder email names the last day and carries the new link', () => {
  const m = resubmitReminderMail('ja', { name: 'テスト店', url: 'https://example.jp/partners/resubmit/abc', until: untilText('ja', '2026-12-21') });
  assert.match(m.subject, /再申請の期限/);
  assert.match(m.text, /2026年12月21日/);
  assert.match(m.html, /partners\/resubmit\/abc/);
  assert.equal(untilText('en', '2026-12-21'), '21 December 2026');
  for (const l of ['en', 'zh']) assert.ok(resubmitReminderMail(l, { name: 'x', url: 'u', until: 'd' }).subject);
});
