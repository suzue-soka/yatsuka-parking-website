import test from 'node:test';
import assert from 'node:assert/strict';
import { worldPx, fitZoom, CAR_PARK, STATION } from '../lib/map-tiles.js';

test('world pixel of the car park at zoom 16 lands in its tile', () => {
  const p = worldPx(CAR_PARK, 16);
  assert.equal(Math.floor(p.x / 256), 58218);
  assert.equal(Math.floor(p.y / 256), 25776);
});

test('a near shop gets a close zoom, a far one a wider zoom', () => {
  const near = fitZoom(CAR_PARK, [{ lat: 35.8135, lng: 139.8015 }], 400, 260);
  const far = fitZoom(CAR_PARK, [{ lat: 35.68, lng: 139.76 }], 400, 260);
  assert.ok(near >= 15, `near ${near}`);
  assert.ok(far < near, `far ${far}`);
});

test('the station stays in view: a shop next to the car park does not zoom in past the station', () => {
  const shop = { lat: 35.8149, lng: 139.8036 };
  assert.ok(fitZoom(CAR_PARK, [STATION, shop], 338, 219) < fitZoom(CAR_PARK, [shop], 338, 219));
});

test('approved map (sketch 8): car park point inside, a far point outside', async () => {
  const { areaSpot } = await import('../lib/map-tiles.js');
  const s = areaSpot(CAR_PARK);
  assert.ok(s && s.fx > 0.5 && s.fx < 0.7 && s.fy > 0.2 && s.fy < 0.45);
  assert.equal(areaSpot({ lat: 35.68, lng: 139.76 }), null);
  assert.equal(areaSpot(null), null);
});
