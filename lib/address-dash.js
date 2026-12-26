// Dashes in addresses (owner, 2026-12-26): a shop typed 「3ｰ2」 with the katakana long vowel mark. ｰ, ー, －, ‐ or −
// between two digits is written as the half-width "-", while typing and again on save. Nothing else changes.
const DASH_BETWEEN_DIGITS = /(?<=[0-9０-９])[ｰー－‐−](?=[0-9０-９])/g;

/** 「瀬崎1-7-20」 for 「瀬崎1ー7ｰ20」. Empty gives ''. */
export const normalizeAddressDash = (value) => String(value ?? '').replace(DASH_BETWEEN_DIGITS, '-');

/** Input handler: fixes the box's text in place, but never while the Japanese keyboard is still composing. */
export function fixAddressDash(e) {
  const el = e.currentTarget;
  if (e.nativeEvent?.isComposing || e.isComposing) return;
  const fixed = normalizeAddressDash(el.value);
  if (fixed === el.value) return;
  // One character for one character, so the cursor stays where it was
  const { selectionStart, selectionEnd } = el;
  el.value = fixed;
  el.setSelectionRange?.(selectionStart, selectionEnd);
}
