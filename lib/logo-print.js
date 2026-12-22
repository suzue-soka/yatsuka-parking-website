// The logo as the sticker prints it (owner, 2026-12-22): cut to the logo when it has one flat background
// (lib/logo-fit.js), fitted into the name box of the 170 x 110 mm card (lib/sticker-pdf.js), and its
// resolution at that printed size, so admin can see before approving whether the file is good enough to print.
import { fitLogo } from './logo-fit.js';

/** Space for the logo in the sticker's name box, in card units (1 unit = 0.25 mm). */
export const LOGO_BOX = { w: 554, h: 100 };
const MM_PER_UNIT = 0.25;

/** Dots per inch of a w x h px image fitted into the logo box (the smaller of the two scales wins). */
export function printDpi(w, h) {
  if (!(w > 0 && h > 0)) return null;
  const unitsPerPx = Math.min(LOGO_BOX.w / w, LOGO_BOX.h / h);
  return 25.4 / (unitsPerPx * MM_PER_UNIT);
}

/** Levels (owner, 2026-12-22): 250 dpi and up good, 150 to 249 borderline, under 150 too low. */
export const dpiLevel = (dpi) => (dpi == null ? null : dpi >= 250 ? 'good' : dpi >= 150 ? 'fair' : 'low');

/**
 * The logo for the sticker from its file bytes: { logo, logoType, logoBg, width, height } where width and
 * height are the pixels that get printed. A logo with one flat background is cut to the logo itself and its
 * background colour fills the name box; otherwise the file goes as uploaded (WebP turned into PNG).
 */
export async function stickerLogo(data) {
  let sharp = null;
  try {
    sharp = (await import('sharp')).default;
  } catch {
    sharp = null;
  }
  if (sharp) {
    try {
      const { data: px, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      const fit = fitLogo(px, info.width, info.height);
      if (fit) {
        const cut = await sharp(data).extract({ left: fit.box.x, top: fit.box.y, width: fit.box.w, height: fit.box.h }).png().toBuffer();
        return { logo: new Uint8Array(cut), logoType: 'png', logoBg: fit.rgb, width: fit.box.w, height: fit.box.h };
      }
      const meta = await sharp(data).metadata();
      if (data[0] === 0x89 && data[1] === 0x50) return { logo: data, logoType: 'png', logoBg: null, width: meta.width, height: meta.height };
      if (data[0] === 0xff && data[1] === 0xd8) return { logo: data, logoType: 'jpeg', logoBg: null, width: meta.width, height: meta.height };
      return { logo: new Uint8Array(await sharp(data).png().toBuffer()), logoType: 'png', logoBg: null, width: meta.width, height: meta.height };
    } catch {
      // Not readable here: the logo goes on the sticker as uploaded
    }
  }
  if (data[0] === 0x89 && data[1] === 0x50) return { logo: data, logoType: 'png', logoBg: null, width: null, height: null };
  if (data[0] === 0xff && data[1] === 0xd8) return { logo: data, logoType: 'jpeg', logoBg: null, width: null, height: null };
  return { logo: null, logoType: null, logoBg: null, width: null, height: null };
}

/** Resolution of a logo file on the printed sticker: { dpi, level }, or null when the file can't be read. */
export async function logoPrintCheck(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const { width, height } = await stickerLogo(new Uint8Array(await res.arrayBuffer()));
    const dpi = printDpi(width, height);
    return dpi == null ? null : { dpi: Math.round(dpi), level: dpiLevel(dpi) };
  } catch {
    return null;
  }
}
