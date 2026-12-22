// How a shop's logo fills the name box of the map sign card (owner, 2026-12-22, option 2): when the logo has
// one flat background colour, that colour fills the whole box and the surplus background around the logo is
// cut away, so the logo shows larger. Transparent backgrounds are cut the same way and sit on the card.
// Photos and patterned backgrounds stay as they are. Only the display changes; the shop's file is not touched.

// A pixel counts as background when no channel differs from the background colour by more than this
const BG_TOLERANCE = 28;
// Share of the edge ring that must be the background colour
const BG_SHARE = 0.92;
// The outer edge left out of the check (a thin light line from a screenshot or scan, as in ROOP's file)
const EDGE_SKIP = 0.015;
// Space kept around the logo, as a share of the cut-out's larger side
const PAD = 0.06;

const near = (d, i, c) => (c[3] === 0 ? d[i + 3] < 24 : d[i + 3] > 230 && Math.abs(d[i] - c[0]) <= BG_TOLERANCE && Math.abs(d[i + 1] - c[1]) <= BG_TOLERANCE && Math.abs(d[i + 2] - c[2]) <= BG_TOLERANCE);

/**
 * Looks at RGBA pixels (`data` of an ImageData) and returns null when the logo has no single flat background,
 * otherwise { color: 'rgb(...)' and rgb: [r, g, b] (both null when transparent), box: { x, y, w, h } } with the
 * part to show.
 */
export function fitLogo(data, width, height) {
  if (!width || !height || data.length < width * height * 4) return null;
  const skip = Math.min(Math.floor(Math.min(width, height) * EDGE_SKIP), 8);
  const x0 = skip;
  const y0 = skip;
  const x1 = width - 1 - skip;
  const y1 = height - 1 - skip;
  if (x1 - x0 < 8 || y1 - y0 < 8) return null;

  // The ring just inside the edge: its most common colour (rounded) is the candidate background
  const ring = [];
  for (let x = x0; x <= x1; x += 1) ring.push((y0 * width + x) * 4, (y1 * width + x) * 4);
  for (let y = y0 + 1; y < y1; y += 1) ring.push((y * width + x0) * 4, (y * width + x1) * 4);
  const counts = new Map();
  for (const i of ring) {
    const key = data[i + 3] < 24 ? 'clear' : data[i + 3] > 230 ? `${data[i] >> 3},${data[i + 1] >> 3},${data[i + 2] >> 3}` : 'half';
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const [top] = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (!top || top[0] === 'half') return null;
  let bg;
  if (top[0] === 'clear') bg = [0, 0, 0, 0];
  else {
    // Average of the ring pixels in that bucket, so the fill matches the logo exactly
    const sum = [0, 0, 0];
    let n = 0;
    for (const i of ring) {
      if (data[i + 3] > 230 && `${data[i] >> 3},${data[i + 1] >> 3},${data[i + 2] >> 3}` === top[0]) {
        sum[0] += data[i];
        sum[1] += data[i + 1];
        sum[2] += data[i + 2];
        n += 1;
      }
    }
    bg = [Math.round(sum[0] / n), Math.round(sum[1] / n), Math.round(sum[2] / n), 255];
  }
  let same = 0;
  for (const i of ring) if (near(data, i, bg)) same += 1;
  if (same / ring.length < BG_SHARE) return null;

  // The logo itself: rows and columns holding more than a speck of non-background pixels
  const cols = new Uint32Array(width);
  const rows = new Uint32Array(height);
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      if (!near(data, (y * width + x) * 4, bg)) {
        cols[x] += 1;
        rows[y] += 1;
      }
    }
  }
  const minCol = Math.max(1, Math.floor((y1 - y0) * 0.004));
  const minRow = Math.max(1, Math.floor((x1 - x0) * 0.004));
  let l = x0;
  let r = x1;
  let t = y0;
  let b = y1;
  while (l <= x1 && cols[l] < minCol) l += 1;
  while (r >= l && cols[r] < minCol) r -= 1;
  while (t <= y1 && rows[t] < minRow) t += 1;
  while (b >= t && rows[b] < minRow) b -= 1;
  if (l > r || t > b) return null;

  const pad = Math.round(Math.max(r - l + 1, b - t + 1) * PAD);
  const bx = Math.max(x0, l - pad);
  const by = Math.max(y0, t - pad);
  const box = { x: bx, y: by, w: Math.min(x1, r + pad) - bx + 1, h: Math.min(y1, b + pad) - by + 1 };
  return { color: bg[3] === 0 ? null : `rgb(${bg[0]}, ${bg[1]}, ${bg[2]})`, rgb: bg[3] === 0 ? null : bg.slice(0, 3), box };
}
