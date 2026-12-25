import test from 'node:test';
import assert from 'node:assert/strict';
import { answersOf, openTypes, simRows, digitsOnly } from '../lib/service-answers.js';

const shop = { open: '10:00', close: '19:00' };
const sum = (rows) => rows.reduce((a, r) => a + r.total, 0);
const buttons = (types, o) => [...new Set(simRows(types, o).rows.map((r) => r.value))];

test('the whole fee, everyone 1 hour: a 400円 button, 60 visitors = 24,000円 (owner, 2026-12-24)', () => {
  const { rows } = simRows([{ h: '1', n: '60', basis: 'time' }], shop);
  assert.deepEqual(rows.map((r) => [r.value, r.per, r.total]), [[400, 400, 24000]]);
});

test('the whole fee, 1 and 3 hours: a 400円 and a 1,200円 button, 40 and 20 visitors = 40,000円 (owner, 2026-12-25)', () => {
  const { rows } = simRows([{ h: '1', n: '40', basis: 'time' }, { h: '3', n: '20', basis: 'time' }], shop);
  assert.deepEqual(rows.map((r) => [r.value, r.per, r.total]), [[400, 400, 16000], [1200, 1200, 24000]]);
  assert.equal(sum(rows), 40000);
  // Stays with the same fee share a button: 3 hours and 5 hours both cost the day maximum
  assert.deepEqual(buttons([{ h: '1', n: '1', basis: 'time' }, { h: '3', n: '1', basis: 'time' }, { h: '5', n: '1', basis: 'time' }], shop), [400, 1200]);
  // Never more than the fee from opening to closing: 10:00 to 12:00 is 800円
  assert.deepEqual(buttons([{ h: '1', n: '1', basis: 'time' }, { h: '3', n: '1', basis: 'time' }], { open: '10:00', close: '12:00' }), [400, 800]);
});

test('any length while open: the fee from opening to closing', () => {
  const { rows } = simRows([{ h: '1', n: '10', all: true, basis: 'time' }], shop);
  assert.deepEqual(rows.map((r) => [r.value, r.total]), [[1200, 12000]]);
  // 08:00 to 08:00, 24 hours: day maximum and night maximum
  assert.equal(simRows([{ h: '1', n: '1', all: true, basis: 'time' }], { open: '08:00', close: '08:00' }).rows[0].value, 1800);
});

test('part of the fee: the amount chosen, one button for each amount', () => {
  const types = [{ h: '1', n: '30', basis: 'fixed', pick: 400, buy: '1000' }, { h: '1', n: '10', basis: 'fixed', pick: 800, buy: '3000' }];
  const { rows } = simRows(types, { ...shop, needBuy: true });
  assert.deepEqual(rows.map((r) => [r.value, r.total, r.done]), [[400, 12000, true], [800, 8000, true]]);
  // A purchase answer without its amount is not complete
  assert.equal(simRows([{ h: '1', n: '30', basis: 'fixed', pick: 400, buy: '' }], { ...shop, needBuy: true }).rows[0].done, false);
  assert.equal(simRows([{ h: '1', n: '30', basis: 'time', buy: '' }], { ...shop, needBuy: true }).rows[0].set, false);
});

test('two amounts without a purchase condition: two buttons, each with its visitors (owner, 2026-12-25)', () => {
  const types = [{ h: '1', n: '50', basis: 'fixed', pick: 400, buy: '' }, { h: '1', n: '50', basis: 'fixed', pick: 1200, buy: '' }];
  const { rows } = simRows(types, shop);
  assert.deepEqual(rows.map((r) => [r.value, r.total, r.done]), [[400, 20000, true], [1200, 60000, true]]);
  assert.equal(sum(rows), 80000);
  // Saved and opened again: the same two amounts, still without a purchase condition
  assert.deepEqual(openTypes(types, '10:00', '19:00').map((ty) => [ty.basis, ty.pick, ty.n, ty.buy]), [['fixed', 400, '50', ''], ['fixed', 1200, '50', '']]);
  assert.deepEqual(answersOf(openTypes(types, '10:00', '19:00')), { cover: 'part', cond: 'come', time: 'any' });
});

test('part of the fee, 1 and 3 hours: a button for each stay, its fee or less (owner, 2026-12-25)', () => {
  // The fee of each stay is proposed: 400円 and 1,200円
  const types = [{ h: '1', n: '40', basis: 'time', part: true, pick: null }, { h: '3', n: '20', basis: 'time', part: true, pick: null }];
  assert.deepEqual(simRows(types, shop).rows.map((r) => [r.value, r.total]), [[400, 16000], [1200, 24000]]);
  assert.deepEqual(answersOf(types), { cover: 'part', cond: 'come', time: 'diff' });
  // The shop lowers the 3-hour customers to 800円: the estimate follows
  const lower = [{ h: '1', n: '40', basis: 'time', part: true, pick: null }, { h: '3', n: '20', basis: 'time', part: true, pick: 800 }];
  assert.deepEqual(simRows(lower, shop).rows.map((r) => [r.value, r.per, r.total]), [[400, 400, 16000], [800, 800, 16000]]);
  // Saved (each line with its button) and opened again: the same answers, stays and buttons
  const saved = [{ h: '1', n: '40', basis: 'time', part: true, pick: 400 }, { h: '3', n: '20', basis: 'time', part: true, pick: 800 }];
  const again = openTypes(saved, '10:00', '19:00');
  assert.deepEqual(again.map((ty) => [ty.h, ty.basis, ty.part, ty.pick]), [['1', 'time', true, null], ['3', 'time', true, 800]]);
  assert.deepEqual(answersOf(again), { cover: 'part', cond: 'come', time: 'diff' });
  assert.deepEqual(buttons(again, shop), [400, 800]);
  // One stay, with a purchase condition
  assert.deepEqual(answersOf([{ h: '2', basis: 'time', part: true, buy: '3000' }]), { cover: 'part', cond: 'buy', time: 'same' });
});

test('a hotel keeps its stays and its own choice', () => {
  const { rows } = simRows([{ h: '20', n: '10', basis: 'time', pick: null }, { h: '20', n: '5', basis: 'time', pick: 4800 }], { open: '15:00', close: '11:00', hotel: true });
  assert.deepEqual(rows.map((r) => r.value), [3000, 4800]);
});

test('the answers a saved list stands for', () => {
  assert.deepEqual(answersOf(null), { cover: '', cond: '', time: '' });
  assert.deepEqual(answersOf([{ h: '1', basis: 'time' }]), { cover: 'all', cond: 'come', time: 'same' });
  assert.deepEqual(answersOf([{ h: '1', basis: 'time', buy: '2000' }, { h: '3', basis: 'time', buy: '2000' }]), { cover: 'all', cond: 'buy', time: 'diff' });
  assert.deepEqual(answersOf([{ all: true, basis: 'time' }]), { cover: 'all', cond: 'come', time: 'any' });
  // Amounts not tied to a stay: the time is not fixed
  assert.deepEqual(answersOf([{ basis: 'fixed', pick: 400, buy: '4500' }]), { cover: 'part', cond: 'buy', time: 'any' });
  assert.deepEqual(answersOf([{ basis: 'fixed', pick: 400, buy: '' }]), { cover: 'part', cond: 'come', time: 'any' });
});

test('saved applications and settings open with the buttons they had', () => {
  // Fixed amounts with a purchase amount, as the form saved them before 2026-12-24: unchanged
  const one = [{ h: '1', m: '0', n: '120', all: false, buy: '4500', pick: null, basis: 'fixed' }];
  assert.deepEqual(openTypes(one, '09:00', '19:30'), one);
  const two = [{ h: '1', m: '0', n: '50', all: false, buy: '1', pick: 400, basis: 'fixed' }, { h: '1', m: '0', n: '50', all: false, buy: '1', pick: 1200, basis: 'fixed' }];
  assert.deepEqual(openTypes(two, '10:00', '19:00'), two);
  assert.deepEqual(buttons(openTypes(two, '10:00', '19:00'), { ...shop, needBuy: true }), [400, 1200]);
  // Saved before 2026-12-24: 1 hour and 3 hours were two buttons, and they still are
  const old = [{ h: '1', n: '50', basis: 'time', pick: null }, { h: '3', n: '20', basis: 'time', pick: null }];
  assert.deepEqual(openTypes(old, '10:00', '19:00'), old);
  assert.deepEqual(answersOf(openTypes(old, '10:00', '19:00')), { cover: 'all', cond: 'come', time: 'diff' });
  assert.deepEqual(buttons(openTypes(old, '10:00', '19:00'), shop), [400, 1200]);
  // Saved on 2026-12-24 or 25, one 1,200円 button for both stays: it stays one 1,200円 button, as amounts
  const shared = [{ h: '1', n: '40', basis: 'time', pick: 1200, buy: '' }, { h: '3', n: '20', basis: 'time', pick: 1200, buy: '' }];
  assert.deepEqual(openTypes(shared, '10:00', '19:00').map((ty) => [ty.basis, ty.pick, ty.n]), [['fixed', 1200, '40'], ['fixed', 1200, '20']]);
  assert.deepEqual(buttons(openTypes(shared, '10:00', '19:00'), shop), [1200]);
  // One visit by time, or the whole opening time: the same single button, so the whole-fee answer
  assert.deepEqual(answersOf(openTypes([{ h: '2', n: '80', basis: 'time', pick: null }], '11:00', '22:00')), { cover: 'all', cond: 'come', time: 'same' });
  assert.deepEqual(answersOf(openTypes([{ h: '1', n: '30', all: true, basis: 'time', pick: null }], '10:00', '19:00')), { cover: 'all', cond: 'come', time: 'any' });
  // An amount the shop picked for a visit by time becomes that amount
  assert.deepEqual(openTypes([{ h: '3', n: '20', basis: 'time', pick: 800 }], '10:00', '19:00').map((ty) => [ty.basis, ty.pick]), [['fixed', 800]]);
  // Visits by time next to a fixed amount: each keeps the value its button had
  const mixed = openTypes([{ h: '3', n: '20', basis: 'time', pick: null }, { h: '1', n: '5', basis: 'fixed', pick: 400 }], '10:00', '19:00');
  assert.deepEqual(mixed.map((ty) => [ty.basis, ty.pick]), [['fixed', 1200], ['fixed', 400]]);
  // A hotel's list is not touched
  const hotel = [{ h: '20', n: '10', basis: 'time', pick: 4800 }];
  assert.deepEqual(openTypes(hotel, '15:00', '11:00', { hotel: true }), hotel);
});

test('what the form saves opens as the same answers', () => {
  // 1 hour and 3 hours, a 400円 and a 1,200円 button: each line is saved with its own button
  const diff = [{ h: '1', n: '40', basis: 'time', pick: 400, buy: '' }, { h: '3', n: '20', basis: 'time', pick: 1200, buy: '' }];
  const again = openTypes(diff, '10:00', '19:00');
  assert.deepEqual(answersOf(again), { cover: 'all', cond: 'come', time: 'diff' });
  assert.deepEqual(again.map((ty) => [ty.h, ty.n, ty.pick]), [['1', '40', null], ['3', '20', null]]);
  assert.deepEqual(buttons(again, shop), [400, 1200]);
  // The whole fee for purchases, any length while open
  const any = openTypes([{ h: '1', n: '30', all: true, basis: 'time', pick: 1200, buy: '3000' }], '10:00', '19:00');
  assert.deepEqual(answersOf(any), { cover: 'all', cond: 'buy', time: 'any' });
  assert.equal(any[0].buy, '3000');
});

// The number blanks of the sentences are text boxes that keep digits only (owner, 2026-12-25)
test('a number blank keeps the digits: full-width ones count, letters, signs and commas are dropped', () => {
  assert.equal(digitsOnly('4500'), '4500');
  assert.equal(digitsOnly('４５００'), '4500');
  assert.equal(digitsOnly('1,000円'), '1000');
  assert.equal(digitsOnly('12e'), '12');
  assert.equal(digitsOnly('45-0'), '450');
  assert.equal(digitsOnly('4.50'), '450');
  assert.equal(digitsOnly('-'), '');
  assert.equal(digitsOnly(''), '');
});

test('the hours blank also keeps one decimal point, so part of an hour can become the next hour (owner, 2026-12-06)', () => {
  assert.equal(digitsOnly('2.5', true), '2.5');
  assert.equal(digitsOnly('２．５', true), '2.5');
  assert.equal(digitsOnly('２。５', true), '2.5');
  assert.equal(digitsOnly('2.', true), '2.');
  assert.equal(digitsOnly('1.2.3', true), '1.23');
  assert.equal(digitsOnly('3h', true), '3');
});
