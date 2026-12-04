import { revalidatePath } from 'next/cache';

// Partner logos (owner, 2026-12-04): PNG, JPEG or WebP up to 2 MB, checked by the file's first bytes.
export const LOGO_MAX_BYTES = 2 * 1024 * 1024;
export const LOGO_BUCKET = 'partner-logos';

export function sniffLogo(bytes) {
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: 'jpg', type: 'image/jpeg' };
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: 'png', type: 'image/png' };
  if (bytes.length > 12 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return { ext: 'webp', type: 'image/webp' };
  return null;
}

// The home page logo box in the three languages.
export function revalidateHome() {
  for (const p of ['/', '/en', '/zh']) revalidatePath(p);
}
