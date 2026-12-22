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
