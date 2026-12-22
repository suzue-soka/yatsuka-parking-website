// Phone numbers as shops type them (test 2026-12-23): full-width digits, brackets and long dashes are written
// in half width with hyphens, so the card, the sticker PDF and admin show 048-111-2222 whatever the keyboard.

/**
 * 048-111-2222 for 「０４８（１１１）２２２２」, 「048 111 2222」 or 「048ー111ー2222」. Digits that come without any
 * separator stay as typed (0481112222). Empty gives ''.
 */
export function normalizePhone(value) {
  let v = String(value ?? '').normalize('NFKC').trim();
  if (!v) return '';
  v = v
    .replace(/[‐‑‒–—―ー−]/g, '-')
    .replace(/^\((\d+)\)\s*/, '$1-')
    .replace(/(\d)\s*\((\d+)\)\s*(\d)/g, '$1-$2-$3')
    .replace(/(\d)\s+(?=\d)/g, '$1-')
    .replace(/\s*-\s*/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
  return v;
}
