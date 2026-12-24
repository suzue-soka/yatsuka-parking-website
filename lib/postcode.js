// Japanese postcodes (owner, 2026-12-22): typed with or without a hyphen, in half- or full-width digits;
// saved as 340-0022. The address lookup runs on our server (app/api/postcode), so the browser needs no
// outside host in the Content-Security-Policy.

/** The 7 digits of a postcode, or null when the text is not a 7-digit postcode. */
export function postcodeDigits(value) {
  const v = String(value ?? '').normalize('NFKC').trim().replace(/^〒\s*/, '');
  if (!/^\d{3}[-‐－ー−]?\d{4}$/.test(v)) return null;
  return v.replace(/\D/g, '');
}

/** 340-0022 for a 7-digit postcode; any other text is kept as typed (trimmed), empty gives null. */
export function normalizePostcode(value) {
  const d = postcodeDigits(value);
  if (d) return `${d.slice(0, 3)}-${d.slice(3)}`;
  const v = String(value ?? '').normalize('NFKC').trim();
  return v || null;
}

/** The field's texts in each language. */
export function postcodeText(lang) {
  if (lang === 'en') return { label: 'Postcode', hint: 'With or without a hyphen.', bad: 'Enter the postcode as 7 digits.' };
  if (lang === 'zh') return { label: '邮政编码', hint: '可带或不带连字符。', bad: '请输入7位数字的邮政编码。' };
  return { label: '郵便番号', hint: 'ハイフンなしでも入力できます。', bad: '郵便番号は7桁の数字で入力してください。' };
}

/**
 * Postcode of the address printed on a partner's invoices (owner, 2026-12-24 JST, asked to print it). Fallback is
 * Claude's rule: the billing postcode when the shop gave one; the store's postcode while the billing address is the
 * store's (approval copies 所在地 into it).
 * Null when neither applies (e.g. a billing address changed without a postcode).
 */
export function billingPostcode(p) {
  if (!p) return null;
  if (p.billing_postal_code) return p.billing_postal_code;
  return !p.billing_address || p.billing_address === p.address ? p.postal_code || null : null;
}
