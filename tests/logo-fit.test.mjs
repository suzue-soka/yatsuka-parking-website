import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitLogo } from '../lib/logo-fit.js';

// RGBA image filled by fn(x, y) -> [r, g, b, a]
function image(w, h, fn) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) d.set(fn(x, y), (y * w + x) * 4);
  return d;
}
const brown = [72, 58, 52, 255];
const green = [110, 190, 60, 255];

test('flat background: colour kept, surplus cut away', () => {
  // Tall logo like ROOP's: brown, a light 1 px edge, the mark in the middle
  const d = image(200, 300, (x, y) => (x === 0 || y === 0 || x === 199 || y === 299 ? [248, 248, 241, 255] : x >= 40 && x < 160 && y >= 120 && y < 170 ? green : brown));
  const r = fitLogo(d, 200, 300);
  assert.equal(r.color, 'rgb(72, 58, 52)');
  // 120 x 50 mark plus 6 % of 120 (7 px) on each side
  assert.deepEqual(r.box, { x: 33, y: 113, w: 134, h: 64 });
});

test('transparent background: cut, no fill colour', () => {
  const d = image(100, 100, (x, y) => (x >= 30 && x < 70 && y >= 40 && y < 60 ? green : [0, 0, 0, 0]));
  const r = fitLogo(d, 100, 100);
  assert.equal(r.color, null);
  assert.ok(r.box.w < 60 && r.box.h < 40);
});

test('photo or pattern: left as it is', () => {
  const d = image(100, 100, (x, y) => ((x >> 3) + (y >> 3)) % 2 ? brown : green);
  assert.equal(fitLogo(d, 100, 100), null);
});

test('slight JPEG noise in the background still counts as flat', () => {
  const d = image(120, 120, (x, y) => (x >= 50 && x < 70 && y >= 50 && y < 70 ? green : [250 - ((x * 7 + y * 3) % 9), 250, 250, 255]));
  const r = fitLogo(d, 120, 120);
  assert.ok(r && r.box.w < 40);
});
