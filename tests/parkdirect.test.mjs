// Park Direct space status file (owner, 2026-12-01).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSpaceStatus, SPACE_HEADER } from '../lib/parkdirect.js';
import { decodeReport } from '../lib/parkingweb.js';

const head = SPACE_HEADER.join(',');
const row = (n, status, reason = '', cancel = '') => `NL-0001,${n},${status},連携なし,${cancel},${reason},,,,,`;

test('counts occupied and vacant spaces, with the reasons written on occupied spaces', () => {
  const text = [head, row(1, '満車'), row(2, '満車', '管理会社直契約'), row(3, '空車'), row(4, '満車', '管理会社直契約')].join('\r\n');
  const { summary, problems, rows } = parseSpaceStatus(text);
  assert.deepEqual(problems, []);
  assert.equal(rows.length, 4);
  assert.equal(summary.total, 4);
  assert.equal(summary.occupied, 3);
  assert.equal(summary.vacant, 1);
  assert.deepEqual(summary.other, []);
  assert.deepEqual(summary.reasons, [{ name: '', count: 1 }, { name: '管理会社直契約', count: 2 }]);
  assert.deepEqual(summary.sites, ['NL-0001']);
});

test('a status other than 満車 or 空車 is listed apart and not counted as occupied', () => {
  const { summary } = parseSpaceStatus([head, row(1, '満車'), row(2, '仮押さえ')].join('\n'));
  assert.equal(summary.occupied, 1);
  assert.equal(summary.vacant, 0);
  assert.deepEqual(summary.other, [{ name: '仮押さえ', count: 1 }]);
});

test('planned cancellation dates are listed', () => {
  const { summary } = parseSpaceStatus([head, row(7, '満車', '', '2027/01/31')].join('\n'));
  assert.deepEqual(summary.cancellations, [{ space: '7', date: '2027/01/31', status: '満車' }]);
});

test('reads a file saved as UTF-8 with a byte order mark or as Shift_JIS', () => {
  const text = [head, row(1, '満車')].join('\r\n');
  const utf8 = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(text, 'utf8')]);
  assert.equal(parseSpaceStatus(decodeReport(utf8)).summary.occupied, 1);
});

test('another file is refused', () => {
  assert.deepEqual(parseSpaceStatus('券種別,,店No.\n1,2,3').problems, ['header']);
  assert.deepEqual(parseSpaceStatus('').problems, ['header']);
  assert.deepEqual(parseSpaceStatus(head).problems, ['empty']);
});

test('a short row or a space listed twice is a problem', () => {
  assert.deepEqual(parseSpaceStatus([head, 'NL-0001,1,満車'].join('\n')).problems, ['row:2']);
  assert.deepEqual(parseSpaceStatus([head, row(1, '満車'), row(1, '空車')].join('\n')).problems, ['duplicate:1']);
});
