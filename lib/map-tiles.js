// Web Mercator helpers for the small GSI map beside the sign card (owner, 2026-12-16).
export const CAR_PARK = { lat: 35.814846, lng: 139.803482 };
export const TILE = 256;
// 谷塚駅 (GSI address search): always in view, so the shop sees where it is (owner, 2026-12-17)
export const STATION = { lat: 35.814544, lng: 139.79913 };

/** World pixel of a point at zoom z (Web Mercator). */
export function worldPx({ lat, lng }, z) {
  const n = TILE * 2 ** z;
  const r = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n };
}

/** Largest zoom (17 down to 8) at which every point fits inside w x h, with pad pixels to spare, on a map
 * centred on `center`. */
export function fitZoom(center, points, w, h, pad = 48) {
  for (let z = 17; z > 8; z--) {
    const c = worldPx(center, z);
    const px = points.map((p) => worldPx(p, z));
    if (px.every((p) => Math.abs(p.x - c.x) <= w / 2 - pad && Math.abs(p.y - c.y) <= h / 2 - pad)) return z;
  }
  return 8;
}

// One static map for a shop's position: sketch 8, approved by the owner on 2026-12-22 ("usa el boceto 8 para
// sustituir los mapas en el sitio web"). The drawing is public/maps/shop-area.svg (GSI vector data, redrawn in the
// site palette), the same area as the car park's map sign: a 460 m square, the car park building's centre 48 % from
// the left and 32 % from the top. Used on the application form, the admin partner page and page 2 of the sticker
// PDF. A shop outside it gets no pin.
export const AREA_IMAGE = '/maps/shop-area.svg';
// Top-left corner and side of the square in world pixels at zoom 16 (35.816233, 139.800465 to 35.812100, 139.805561)
export const AREA = { z: 16, left: 14903781.8984, top: 6598746.8338, size: 237.4817 };
// Credit under the map, in the owner's words (2026-12-22); GSI's terms ask for it next to the map
export const AREA_CREDIT = '出典：地理院地図Vector（国土地理院）を加工して作成';

/**
 * Where a point falls on the area, as fractions 0..1 from the top-left corner, or null when it is outside.
 */
export function areaSpot(point) {
  if (!point) return null;
  const p = worldPx(point, AREA.z);
  const fx = (p.x - AREA.left) / AREA.size;
  const fy = (p.y - AREA.top) / AREA.size;
  return fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1 ? { fx, fy } : null;
}

/** The point at fractions 0..1 of the area (the inverse of areaSpot), rounded to 7 decimals (about 1 cm). */
export function areaPoint({ fx, fy }) {
  const n = TILE * 2 ** AREA.z;
  const x = AREA.left + fx * AREA.size;
  const y = AREA.top + fy * AREA.size;
  const lng = (x / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  const r = (v) => Math.round(v * 1e7) / 1e7;
  return { lat: r(lat), lng: r(lng) };
}

/**
 * The shop's point on the map (owner, 2026-12-25): the pin the admin moved by hand (partners.map_pin) when there is
 * one, else the point found from the address. Shops in the same building (Docomo 1F, ZELE 2F) get one point from the
 * address search, so admin can move each pin to where the shop is. A moved pin stays when the address changes later;
 * `addressChanged` tells admin to check it. Returns { lat, lng, title, moved, addressChanged } or null.
 */
export function shopPin(mapPin, found, address) {
  const lat = Number(mapPin?.lat);
  const lng = Number(mapPin?.lng);
  if (mapPin && Number.isFinite(lat) && Number.isFinite(lng)) {
    const norm = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, '');
    return { lat, lng, title: found?.title || '', moved: true, addressChanged: norm(mapPin.address) !== norm(address), found: found || null };
  }
  return found ? { ...found, moved: false, addressChanged: false, found } : null;
}
