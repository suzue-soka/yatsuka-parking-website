import test from 'node:test';
import assert from 'node:assert/strict';
import { printDpi, dpiLevel } from '../lib/logo-print.js';

test('dpi of a logo fitted into the sticker name box (138.5 x 25 mm)', () => {
  // ROOP after the cut: 538 x 283 px, the height limits it: 283 px over 25 mm
  assert.equal(Math.round(printDpi(538, 283)), 288);
  // Wide logo: 1385 px over 138.5 mm = 254 dpi
  assert.equal(Math.round(printDpi(1385, 100)), 254);
  assert.equal(printDpi(0, 10), null);
});

test('levels: 250 and up good, 150 to 249 fair, under 150 low (owner, 2026-12-22)', () => {
  assert.equal(dpiLevel(250), 'good');
  assert.equal(dpiLevel(249.9), 'fair');
  assert.equal(dpiLevel(150), 'fair');
  assert.equal(dpiLevel(149), 'low');
  assert.equal(dpiLevel(null), null);
});
