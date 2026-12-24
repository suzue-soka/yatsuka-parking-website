// Rule B application values (owner, 2026-11-29): opening hours → fee, 1–2 values per machine in yen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { windowFee, stayFee, minutesForValue } from '../lib/partner-rate.js';
import { valueItems, hasValues, itemLabel, valueChoices, valueYen, valueRank, parseValue, longCover, longCovers } from '../lib/value-items.js';

const fd = (o) => ({ get: (k) => (k in o ? o[k] : null) });

test('fee from opening to closing at the planned rate', () => {
  assert.equal(windowFee('10:00', '19:00'), 1200); // day cap
  assert.equal(windowFee('15:00', '10:00'), 2600); // 1,200 + 600 + 800
  assert.equal(windowFee('09:00', '23:30'), 1400);
  assert.equal(stayFee(10 * 60, 60), 400); // 1 hour by day
  assert.equal(minutesForValue(400), 60);
});

test('accepts one or two values per machine: time tickets, or the fee after a whole hour from opening above 1,200円', () => {
  const r = valueItems(fd({ open_time: '10:00', close_time: '19:00', count: '2', v_0_0: 't1', v_0_1: '1300', v_1_0: 't3' }));
  assert.deepEqual(r, { open: '10:00', close: '19:00', total: 1200, items: [{ values: ['t1', 1300] }, { values: ['t3'] }] });
  assert.equal(hasValues(r.items), true);
  assert.equal(itemLabel(r.items[0], (v) => `${v}円`, (c) => c), '1時間・1300円');
  assert.equal(itemLabel(r.items[1], (v) => `${v}円`, (c) => c, undefined, (h) => `${h} hours`), '3 hours');
});

test('same value on both buttons is kept once', () => {
  const r = valueItems(fd({ open_time: '9:00', close_time: '18:00', count: '1', v_0_0: 't2', v_0_1: 't2' }));
  assert.deepEqual(r.items, [{ values: ['t2'] }]);
  assert.equal(r.open, '09:00');
});

test('time tickets replace 400/800/1,200円 for shops; Suzue can still set any amount (owner, 2026-12-24)', () => {
  assert.deepEqual(valueChoices('10:00', '19:00').slice(0, 5), ['t1', 't2', 't3', 1300, 1400]);
  const base = { open_time: '10:00', close_time: '19:00', count: '1' };
  for (const v of ['400', '800', '1200']) assert.equal(valueItems(fd({ ...base, v_0_0: v })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: 't4' })), null);
  assert.deepEqual(valueItems(fd({ ...base, v_0_0: '1200' }), { admin: true }).items, [{ values: [1200] }]);
  assert.deepEqual(valueItems(fd({ ...base, v_0_0: '1200' }), { extra: [1200] }).items, [{ values: [1200] }]);
  assert.equal(valueItems(fd({ ...base, v_0_0: '800' }), { extra: [1200] }), null);
  // What a ticket takes off at most, from opening: 3 hours by day 1,200円, from 21:00 400 + 100 + 100
  assert.equal(valueYen('t3', 10 * 60), 1200);
  assert.equal(valueYen('t3', 21 * 60), 600);
  assert.equal(valueYen(1400, 0), 1400);
  assert.ok(valueRank('t3') < valueRank(1300) && valueRank(1300) < valueRank('full'));
  assert.equal(parseValue('t2'), 't2');
  assert.equal(parseValue('1300'), 1300);
  assert.equal(parseValue('x'), null);
});

test('rejects off-step values, missing hours and bad counts', () => {
  const base = { open_time: '10:00', close_time: '19:00', count: '1' };
  assert.notEqual(valueItems(fd({ ...base, v_0_0: '1300' })), null); // 10:00 → 23:00: 1,200 + 1 night hour
  assert.notEqual(valueItems(fd({ ...base, v_0_0: 't3' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '450' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '300' })), null); // not a whole hour
  assert.equal(valueItems(fd({ ...base, v_0_0: '1000' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '0' })), null);
  assert.equal(valueItems(fd({ ...base, v_0_0: '12000' })), null); // shops at most 1,800円 (owner, 2026-12-24)
  assert.notEqual(valueItems(fd({ ...base, v_0_0: '12000' }), { hotel: true }), null); // hotels: no fixed maximum
  assert.equal(valueItems(fd({ ...base, v_0_0: '2000' })), null); // not on the fee curve from 10:00
  assert.equal(valueItems(fd({ ...base })), null);
  assert.equal(valueItems(fd({ open_time: '', close_time: '19:00', count: '1', v_0_0: 't1' })), null);
  assert.equal(valueItems(fd({ ...base, count: '60', v_0_0: 't1' })), null);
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
  const r = valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000', v_0_1: '8400' }), { hotel: true });
  assert.equal(r.total, 3000); // 1,200 + 600 + 1,200
  assert.deepEqual(r.items, [{ values: [3000, 8400] }]);
  // hotels choose 1泊〜4泊, 1週間〜4週間 (owner, 2026-12-24): 3,200円 is not one of them
  assert.equal(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3200' }), { hotel: true }), null);
  const from15 = 15 * 60;
  assert.equal(coveredMinutes(from15, 1200), 7 * 60); // until 22:00 (day maximum)
  assert.equal(coveredMinutes(from15, 1600), 11 * 60); // night 100円/60分 → until 02:00
  assert.equal(coveredMinutes(from15, 3000), 31 * 60); // the day maximum again: until 22:00 the next day
  assert.equal(coveredMinutes(from15, 3200), 33 * 60); // + 2 night hours: until 00:00
  assert.equal(stayFee(from15, 92 * 60), 8400); // four nights, until 11:00 on day 5
  assert.equal(coveredMinutes(from15, 8400) >= 92 * 60, true);
});

test('value steps follow the fee curve from opening (owner, 2026-12-02)', async () => {
  const { valueSteps } = await import('../lib/value-items.js');
  const hotel = valueSteps('15:00', '11:00');
  assert.deepEqual(hotel.slice(0, 12), [400, 800, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 2200, 2600, 3000]);
  assert.equal(hotel.includes(2800), false);
  assert.equal(hotel.includes(8400), true);
  assert.equal(hotel[hotel.length - 1] > 8400, true); // no 8,400円 cap (owner, 2026-12-03)
  assert.deepEqual(valueSteps('10:00', '11:30').slice(0, 3), [400, 600, 800]); // the opening-hours fee is a choice
  assert.notEqual(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000' }), { hotel: true }), null);
  assert.equal(valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '2800' }), { hotel: true }), null);
});

test('全額無料 is accepted as a button value and labelled (owner, 2026-12-02)', () => {
  const r = valueItems(fd({ open_time: '15:00', close_time: '11:00', count: '1', v_0_0: '3000', v_0_1: 'full' }), { hotel: true });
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

test('time tickets in the Amano email, the shop emails and the map sign card (owner, 2026-12-24)', async () => {
  const { amanoMachineLine } = await import('../lib/button-ids.js');
  const { machineLines } = await import('../lib/content/mail.js');
  const { discountText } = await import('../lib/sign-card.js');
  assert.equal(amanoMachineLine({ buttons: [{ store_no: 4, value: 't3' }, { store_no: 5, value: null }] }), '店No.04：3時間、店No.05：未使用');
  assert.equal(machineLines('ja', [{ values: ['t1', 1300] }])[0], 'ボタン1 1時間無料、ボタン2 1,300円');
  assert.equal(machineLines('en', [{ values: ['t2'] }])[0], 'Button 1 2 hours free');
  assert.equal(discountText('t3'), '3時間分の駐車料金を割引');
  assert.equal(discountText(1400), '1,400円割引');
});

test('a visit longer than 3 hours gets 1,200円, which the shop may then choose (owner, 2026-12-24)', () => {
  assert.equal(longCover('10:00', '19:00', 180), null);
  assert.equal(longCover('10:00', '19:00', 240), 1200);
  assert.equal(longCover('10:00', '19:00', 13 * 60), 1200);
  assert.deepEqual(longCovers('10:00', '19:00', [{ h: '1' }, { h: '5' }, { h: '2', basis: 'fixed' }]), [1200]);
  assert.deepEqual(longCovers('10:00', '19:00', [{ h: '1', all: true }]), [1200]);
  assert.deepEqual(longCovers('10:00', '12:00', [{ h: '1', all: true }]), []);
  const base = { open_time: '10:00', close_time: '19:00', count: '1', v_0_0: '1200' };
  assert.equal(valueItems({ get: (k) => (k in base ? base[k] : null) }), null);
  assert.deepEqual(valueItems({ get: (k) => (k in base ? base[k] : null) }, { extra: longCovers('10:00', '19:00', [{ h: '4' }]) }).items, [{ values: [1200] }]);
});

test('shops choose amounts up to 1,800円; hotels and the admin correction go higher (owner, 2026-12-24)', async () => {
  const { valueChoices } = await import('../lib/value-items.js');
  const yen = (o) => valueChoices('10:00', '20:00', o).filter((v) => typeof v === 'number');
  assert.ok(yen({}).every((v) => v > 1200 && v <= 1800));
  assert.ok(yen({}).includes(1800));
  assert.ok(yen({ hotel: true }).some((v) => v > 1800));
  assert.ok(yen({ admin: true }).some((v) => v > 1800));
  assert.ok(yen({ extra: [2600] }).includes(2600));
});

test('hotel stays from check-in to checkout (owner, 2026-12-24)', async () => {
  const { hotelStays } = await import('../lib/value-items.js');
  assert.deepEqual(hotelStays('15:00', '11:00').map((x) => x.value), [3000, 4800, 6600, 8400, 13800, 26400, 39000, 51600]);
  assert.deepEqual(valueChoices('15:00', '11:00', { hotel: true }).slice(3), [3000, 4800, 6600, 8400, 13800, 26400, 39000, 51600]);
});
