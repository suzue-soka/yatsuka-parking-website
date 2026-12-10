import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePaperQty, paperText, paperQtyOf } from '../lib/paper-order.js';

const N = ['10巻セット', '60巻セット'];

test('paper quantities: at least one set in total', () => {
  assert.deepEqual(parsePaperQty('2,1'), [2, 1]);
  assert.deepEqual(parsePaperQty('0,1'), [0, 1]);
  assert.equal(parsePaperQty('0,0'), null);
  assert.equal(parsePaperQty(''), null);
  assert.equal(parsePaperQty('1'), null);
  assert.equal(parsePaperQty('-1,2'), null);
  assert.equal(parsePaperQty('1000,0'), null);
});

test('paper text for Amano and back', () => {
  assert.equal(paperText([2, 1], N), 'SP-7 10巻セット ×2、SP-7 60巻セット ×1');
  assert.equal(paperText([0, 3], N), 'SP-7 60巻セット ×3');
  assert.equal(paperQtyOf('SP-7 10巻セット ×2、SP-7 60巻セット ×1', N), '2,1');
  // An application sent before the cart chose one set
  assert.equal(paperQtyOf('SP-7 60巻セット', N), '0,1');
  assert.equal(paperQtyOf(null, N), '');
});
