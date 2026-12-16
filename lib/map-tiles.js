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
