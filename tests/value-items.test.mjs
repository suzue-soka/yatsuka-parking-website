// Rule B application values (owner, 2026-11-29): opening hours → fee, 1–2 values per machine in yen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { windowFee, stayFee, minutesForValue } from '../lib/partner-rate.js';
import { valueItems, hasValues, itemLabel } from '../lib/value-items.js';

const fd = (o) => ({ get: (k) => (k in o ? o[k] : null) });

test('fee from opening to closing at the planned rate', () => {
  assert.equal(windowFee('10:00', '19:00'), 1200); // day cap
  assert.equal(windowFee('15:00', '10:00'), 2600); // 1,200 + 600 + 800
  assert.equal(windowFee('09:00', '23:30'), 1400);
  assert.equal(stayFee(10 * 60, 60), 400); // 1 hour by day
  assert.equal(minutesForValue(400), 60);
});

test('accepts one or two values per machine: 1, 2, 3 hours or an amount above 1,200円 (owner, 2026-12-24)', () => {
  const r = valueItems(fd({ open_time: '10:00', close_time: '19:00', count: '2', v_0_0: 'h1', v_0_1: 'h3', v_1_0: '1300' }));
  assert.deepEqual(r, { open: '10:00', close: '19:00', total: 1200, items: [{ values: ['h1', 'h3'] }, { values: [1300] }] });
  assert.equal(hasValues(r.items), true);
  assert.equal(itemLabel(r.items[0], (v) => `${v}円`, (c) => c), '1時間・3時間');
  assert.equal(itemLabel(r.items[0], (v) => `${v}円`, (c) => c, 'full', 'en'), '1 hour・3 hours');
  // 400円, 800円 and 1,200円 are no longer shop choices; 1,200円 only in Suzue's admin form
  for (const v of ['400', '800', '1200', 'h4']) assert.equal(valueItems(fd({ open_time: '10:00', close_time: '19:00', count: '1', v_0_0: v })), null);
  assert.notEqual(valueItems(fd({ open_time: '10:00', close_time: '19:00', count: '1', v_0_0: '1200' }), { admin: true }), null);
  assert.equal(valueItems(fd({ open_time: '10:00', close_time: '19:00', count: '1', v_0_0: '800' }), { admin: true }), null);
});

test('time tickets: cost of the first hours from opening, the driver pays after them (owner, 2026-12-24)', async () => {
  const { valueYen, valueMinutes, customerPays, suggestValue, valueSteps, byValue } = await import('../lib/value-items.js');
  const ten = 10 * 60;
  assert.equal(valueYen('h3', ten), 1200);
  assert.equal(valueYen('h3', 21 * 60), 600); // 21:00: 400 + 2 night hours
  assert.equal(valueMinutes('h2', ten), 120);
  // Jose's example: 10:00-15:00 with a 3-hour ticket, the shop pays 1,200円 and the driver 800円
  assert.equal(customerPays('h3', ten, 300), 800);
  assert.equal(customerPays('h3', ten, 180), 0);
  const steps = valueSteps('10:00', '20:00');
  assert.equal(suggestValue(steps, ten, 60, 1200), 'h1');
  assert.equal(suggestValue(steps, ten, 180, 1200), 'h3');
  // A whole-day visit: never above the opening-hours fee, so 3 hours (1,200円 is admin only)
  assert.equal(suggestValue(steps, ten, 600, 1200), 'h3');
  assert.deepEqual(['full', 1300, 'h3', 'h1'].sort(byValue), ['h1', 'h3', 1300, 'full']);
});

test('same value on both buttons is kept once', () => {
  const r = valueItems(fd({ open_time: '9:00', close_time: '18:00', count: '1', v_0_0: 'h1', v_0_1: 'h1' }));
  assert.deepEqual(r.items, [{ values: ['h1'] }]);
  assert.equal(r.open, '09:00');
});

test('rejects off-step values, missing hours and bad counts', () => {
  const base = { open_time: '10:00', close_time: '19:00', count: '1' };
  assert.notEqual(valueItems(fd({ ...base, v_0_0: '1300' })), null); // 10:00 → 23:00: 1,200 + 1 night hour
  assert.equal(valueItems(fd({ ...base, v_0_0: '450' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '300' })), null); // not a whole hour
  assert.equal(valueItems(fd({ ...base, v_0_0: '1000' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '0' })), null);
  assert.notEqual(valueItems(fd({ ...base, v_0_0: '12000' })), null); // no fixed maximum (owner, 2026-12-03)
  assert.equal(valueItems(fd({ ...base, v_0_0: '2000' })), null); // not on the fee curve from 10:00
  assert.equal(valueItems(fd({ ...base })), null);
  assert.equal(valueItems(fd({ open_time: '', close_time: '19:00', count: '1', v_0_0: 'h1' })), null);
  assert.equal(valueItems(fd({ ...base, count: '6', v_0_0: 'h1' })), null);
});

test('older requests with discount codes still read', () => {
  assert.equal(hasValues([{ discounts: ['1h'] }]), false);
  assert.equal(itemLabel({ discounts: ['1h', '3h'] }, (v) => v, (c) => c.toUpperCase()), '1H・3H');
});

test('cost estimate: customers × validation value; value from a daytime duration', async () => {
  const { monthlyEstimate, valueForMinutes } = await import('../lib/partner-rate.js');
  assert.equal(valueForMinutes(60), 400);
  assert.equal(valueForMinutes(180), 1200);
  assert.equal(valueForMinutes(30), 200);
  assert.equal(monthlyEstimate(200, 400), 80000);
  assert.equal(monthlyEstimate(0, 400), null);
  assert.equal(monthlyEstimate('', 400), null);
  assert.equal(monthlyEstimate(1.5, 400), null);
});

test('values above the opening-hours fee (hotel case, owner 2026-12-02)', async () => {
  const { coveredMinutes } = await import('../lib/partner-rate.js');
  const r = valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3200', v_0_1: '8400' }));
  assert.equal(r.total, 3000); // 1,200 + 600 + 1,200
  assert.deepEqual(r.items, [{ values: [3200, 8400] }]);
  const from15 = 15 * 60;
  assert.equal(coveredMinutes(from15, 1200), 7 * 60); // until 22:00 (day maximum)
  assert.equal(coveredMinutes(from15, 1600), 11 * 60); // night 100円/60分 → until 02:00
  assert.equal(coveredMinutes(from15, 3000), 31 * 60); // the day maximum again: until 22:00 the next day
  assert.equal(coveredMinutes(from15, 3200), 33 * 60); // + 2 night hours: until 00:00
  assert.equal(stayFee(from15, 92 * 60), 8400); // four nights, until 11:00 on day 5
  assert.equal(coveredMinutes(from15, 8400) >= 92 * 60, true);
});

test('value steps: 1, 2, 3 hours, then the fee curve from opening above 1,200円 (owner, 2026-12-02, 2026-12-24)', async () => {
  const { valueSteps, yenSteps } = await import('../lib/value-items.js');
  const hotel = valueSteps('15:00', '11:00');
  assert.deepEqual(hotel.slice(0, 12), ['h1', 'h2', 'h3', 1300, 1400, 1500, 1600, 1700, 1800, 2200, 2600, 3000]);
  assert.deepEqual(valueSteps('15:00', '11:00', { admin: true }).slice(0, 5), ['h1', 'h2', 'h3', 1200, 1300]);
  assert.equal(hotel.includes(2800), false);
  assert.equal(hotel.includes(8400), true);
  assert.equal(hotel[hotel.length - 1] > 8400, true); // no 8,400円 cap (owner, 2026-12-03)
  assert.deepEqual(yenSteps('10:00', '11:30').slice(0, 3), [400, 600, 800]); // the opening-hours fee is in the curve
  assert.notEqual(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000' })), null);
  assert.equal(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '2800' })), null);
});

test('全額無料 is accepted as a button value and labelled (owner, 2026-12-02)', () => {
  const r = valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000', v_0_1: 'full' }));
  assert.deepEqual(r.items, [{ values: [3000, 'full'] }]);
  assert.equal(itemLabel(r.items[0], (v) => `${v}円`, (c) => c), '3000円・全額無料');
  assert.equal(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: 'FULL' })), null);
});

test('customer types of the simulator ride along with a request, or are dropped when not valid', async () => {
  const { simTypes } = await import('../lib/value-items.js');
  // Whole hours from 1 hour, or the whole opening time (owner, 2026-12-06)
  const ok = [{ h: '1', m: '0', n: '500', pick: null }, { h: 3, n: 20, pick: 'full', all: true }];
  assert.deepEqual(simTypes(fd({ sim_types: JSON.stringify(ok) })), [
    { h: '1', m: '0', n: '500', pick: null, all: false, basis: 'time', buy: '' },
    { h: '3', m: '0', n: '20', pick: 'full', all: true, basis: 'time', buy: '' },
  ]);
  // A fixed amount with a purchase condition (owner, 2026-12-15): no whole-time tick, no 全額無料
  const fixed = [{ h: 1, n: 240, pick: 400, basis: 'fixed', buy: '1000' }, { h: 1, n: 5, pick: 'full', all: true, basis: 'fixed', buy: 'x' }];
  assert.deepEqual(simTypes(fd({ sim_types: JSON.stringify(fixed) })), [
    { h: '1', m: '0', n: '240', pick: 400, all: false, basis: 'fixed', buy: '1000' },
    { h: '1', m: '0', n: '5', pick: null, all: false, basis: 'fixed', buy: '' },
  ]);
  assert.equal(simTypes(fd({})), null);
  assert.equal(simTypes(fd({ sim_types: 'x' })), null);
  assert.equal(simTypes(fd({ sim_types: '[]' })), null);
  assert.equal(simTypes(fd({ sim_types: JSON.stringify([{ h: 0, n: 5 }]) })), null); // under 1 hour
  assert.equal(simTypes(fd({ sim_types: JSON.stringify([{ h: 1, m: 0, n: 0 }]) })), null);
});

test('application emails name the shop and each machine', async () => {
  const { applicationReceivedMail, applicationRejectedMail, newApplicationNotice } = await import('../lib/content/mail.js');
  const items = [{ values: [400, 1200] }, { values: ['full'] }];
  for (const lang of ['ja', 'en', 'zh']) {
    const m = applicationReceivedMail(lang, { name: 'テスト店舗', hours: '10:00〜20:00', items });
    assert.ok(m.subject && m.text.includes('テスト店舗') && m.text.includes('1,200') && m.text.includes('10:00〜20:00'));
    assert.ok(applicationRejectedMail(lang, { name: 'テスト店舗' }).text.includes('テスト店舗'));
  }
  const n = newApplicationNotice({ name: 'テスト店舗', contact: '担当', phone: '048-000-0000', email: 'a@example.com', hours: '10:00〜20:00', items, url: 'https://example.com/admin/partners/1' });
  assert.ok(n.text.includes('048-000-0000') && n.text.includes('全額無料') && n.text.includes('https://example.com/admin/partners/1'));
});

test('invitation email carries the one-time link and the next steps', async () => {
  const { partnerInviteMail } = await import('../lib/content/mail.js');
  for (const lang of ['ja', 'en', 'zh']) {
    const m = partnerInviteMail(lang, { name: 'テスト店舗', url: 'https://example.com/auth/invite?t=abc&x=1', until: '2026年12月30日 10:56' });
    assert.ok(m.text.includes('t=abc&x=1') && m.html.includes('t=abc&amp;x=1'));
    assert.ok(m.text.includes('Google Authenticator') && m.text.includes('テスト店舗'));
    assert.ok(m.text.includes('2026年12月30日 10:56') && m.html.includes('2026年12月30日 10:56'), 'the email says until when the link works');
  }
});
