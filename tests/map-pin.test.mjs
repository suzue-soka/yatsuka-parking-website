import { test } from 'node:test';
import assert from 'node:assert/strict';
import { areaSpot, areaPoint, shopPin } from '../lib/map-tiles.js';

test('areaPoint is the inverse of areaSpot', () => {
  const p = { lat: 35.8145, lng: 139.8031 };
  assert.deepEqual(areaPoint(areaSpot(p)), p);
});

test('a moved pin wins over the address and notices an address change', () => {
  const found = { lat: 35.814224, lng: 139.802292, title: '埼玉県草加市瀬崎一丁目９番' };
  assert.equal(shopPin(null, found, 'x').moved, false);
  const pin = { lat: 35.8145, lng: 139.8019, address: '埼玉県草加市瀬崎1-9-1 コリーナ谷塚2階' };
  const a = shopPin(pin, found, '埼玉県草加市瀬崎１－９－１　コリーナ谷塚２階');
  assert.equal(a.moved, true);
  assert.equal(a.lat, 35.8145);
  assert.equal(a.addressChanged, false);
  assert.equal(shopPin(pin, found, '埼玉県草加市瀬崎1-9-1 コリーナ谷塚1階').addressChanged, true);
  assert.equal(shopPin(null, null, 'x'), null);
});
