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

// One static map for a shop's position (owner, 2026-12-22 "+++"): the same area on the admin partner page and
// on page 2 of the sticker PDF, centred on the car park, about 400 m each side (800 m wide), the card's 170:110
// shape. A shop outside it gets no pin, only a note: shops that far are not expected to join.
export const AREA_M = 800;
export const AREA_RATIO = 110 / 170;
export const AREA_Z = 16;

/** Metres per world pixel at the car park's latitude and zoom z. */
export const metresPerPx = (z) => (156543.03392 * Math.cos((CAR_PARK.lat * Math.PI) / 180)) / 2 ** z;

/** Width and height of the area in world pixels at zoom z. */
export function areaPx(z = AREA_Z) {
  const w = AREA_M / metresPerPx(z);
  return { w, h: w * AREA_RATIO };
}

/**
 * Where a point falls on the area, as fractions 0..1 from the top-left corner, or null when it is outside.
 */
export function areaSpot(point, z = AREA_Z) {
  if (!point) return null;
  const c = worldPx(CAR_PARK, z);
  const p = worldPx(point, z);
  const { w, h } = areaPx(z);
  const fx = (p.x - c.x) / w + 0.5;
  const fy = (p.y - c.y) / h + 0.5;
  return fx >= 0 && fx <= 1 && fy >= 0 && fy <= 1 ? { fx, fy } : null;
}
