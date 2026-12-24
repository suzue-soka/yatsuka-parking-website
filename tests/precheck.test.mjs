import test from 'node:test';
import assert from 'node:assert/strict';
import { duplicates, nameKey, neededValues, settingsFlags } from '../lib/precheck.js';
import { addWorkingDays } from '../lib/holidays.js';

test('15 working days skip weekends and national holidays', () => {
  // 2026-12-09 (Wed) + 15 working days: 12/10-12/11, 12/14-12/18, 12/21-12/25, 12/28-12/30 → 12/30
  assert.equal(addWorkingDays('2026-12-09', 15), '2026-12-30');
  // 2027-01-01 (元日) and 01-11 (成人の日) are skipped
  assert.equal(addWorkingDays('2026-12-31', 1), '2027-01-04');
  assert.equal(addWorkingDays('2027-01-08', 1), '2027-01-12');
});

test('duplicates by email, phone digits and name without company form', () => {
  const p = { id: 'a', name: '株式会社 ABC', email: 'x@y.jp', phone: '048-111-2222', public_phone: '' };
  const others = [
    { id: 'a', name: 'ABC', email: 'x@y.jp' },
    { id: 'b', name: 'ABC株式会社', email: 'other@y.jp', phone: '0481112222', status: 'active', partner_code: 'P002' },
    { id: 'c', name: 'XYZ', email: 'X@Y.JP', status: 'approved' },
    { id: 'd', name: 'ABC', email: 'x@y.jp', status: 'rejected' },
  ];
  const d = duplicates(p, others);
  assert.deepEqual(d.map((x) => [x.id, x.match]), [['b', ['phone', 'name']], ['c', ['email']], ['d', ['email', 'name']]]);
  assert.equal(nameKey('（株）ＡＢＣ'), 'abc');
});

test('duplicates by corporate / invoice number, with the date and reason of a rejection (2026-12-22)', () => {
  const p = { id: 'a', name: 'New name', reg_number: 'T1030001035108' };
  const others = [
    // Contact data erased 3 months after the rejection: only the name, number, date and reason are left
    { id: 'r', name: 'Old name', reg_number: '1030001035108', status: 'rejected', rejected_at: '2026-09-01T01:00:00Z', review_note: '書類不備' },
    { id: 's', name: 'Other', reg_number: '9999999999999', status: 'active' },
  ];
  assert.deepEqual(duplicates(p, others), [{ id: 'r', name: 'Old name', code: undefined, status: 'rejected', match: ['reg'], rejectedAt: '2026-09-01T01:00:00Z', reason: '書類不備' }]);
  assert.deepEqual(duplicates({ id: 'a', name: 'x', reg_number: '' }, [{ id: 'b', name: 'y', reg_number: '' }]), []);
});

test('settings flags follow the simulator suggestion', () => {
  // 10:00-20:00, a 1-hour visit needs 1時間 and a 3-hour visit 3時間 (time tickets, owner 2026-12-24); 5 hours 1,200円
  const types = [{ h: '1', n: '50' }, { h: '3', n: '20' }];
  assert.deepEqual(neededValues('10:00', '20:00', types), ['t1', 't3']);
  assert.deepEqual(neededValues('10:00', '20:00', [{ h: '5', n: '5' }]), [1200]);
  assert.deepEqual(neededValues('10:00', '20:00', [{ h: '0', n: '5', all: true }]), [1200]);
  // A fixed amount needs the value the shop chose, or 1時間 (owner, 2026-12-15 / 2026-12-24)
  assert.deepEqual(neededValues('10:00', '20:00', [{ h: '1', n: '240', basis: 'fixed', pick: 't2' }, { h: '1', n: '9', basis: 'fixed', pick: null }]), ['t2', 't1']);
  assert.deepEqual(settingsFlags('10:00', '20:00', types, [{ values: ['t1', 't3'] }]), { above: [], full: false, machines: null });
  const odd = settingsFlags('10:00', '20:00', types, [{ values: ['t1', 1600] }, { values: ['full'] }]);
  assert.deepEqual(odd.above, [1600]);
  assert.equal(odd.full, true);
  assert.deepEqual(odd.machines, { have: 2, need: 1 });
  assert.equal(settingsFlags('10:00', '20:00', null, [{ values: [400] }]), null);
});

test('a hotel choosing 全額無料 is not flagged (owner, 2026-12-22: offered to every hotel)', () => {
  const types = [{ h: '0', m: '0', n: '40', all: true }];
  assert.equal(settingsFlags('15:00', '11:00', types, [{ values: ['full'] }]).full, true);
  assert.equal(settingsFlags('15:00', '11:00', types, [{ values: ['full'] }], 'hotel').full, false);
});

test('a hotel needs the stay that covers the visit (owner, 2026-12-24)', async () => {
  const { neededValues } = await import('../lib/precheck.js');
  assert.deepEqual(neededValues('15:00', '11:00', [{ all: true, n: 10 }], true), [3000]);
});
