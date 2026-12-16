// Web Mercator helpers for the small GSI map beside the sign card (owner, 2026-12-16).
export const CAR_PARK = { lat: 35.814846, lng: 139.803482 };
export const TILE = 256;

/** World pixel of a point at zoom z (Web Mercator). */
export function worldPx({ lat, lng }, z) {
  const n = TILE * 2 ** z;
  const r = (lat * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * n, y: ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n };
}

/** Largest zoom (17 down to 8) at which both points fit inside w x h with pad pixels around them. */
export function fitZoom(a, b, w, h, pad = 48) {
  for (let z = 17; z > 8; z--) {
    const p = worldPx(a, z);
    const q = worldPx(b, z);
    if (Math.abs(p.x - q.x) <= w - 2 * pad && Math.abs(p.y - q.y) <= h - 2 * pad) return z;
  }
  return 8;
}

