// Paper roll order of an application (owner, 2026-12-10): a quantity for each set, at least one set in
// total. In the form and the admin edit form the field `paper_roll` holds the quantities as "a,b" (10-roll
// set, 60-roll set); the database keeps the Japanese text Amano reads, e.g. 「SP-7 10巻セット ×2、SP-7 60巻セット ×1」.
// `names` are the set names in the order of getContent(lang).validator.paper.items.

/** "2,1" -> [2, 1]; null unless every quantity is a whole number 0–999 and their sum is at least 1. */
export function parsePaperQty(value, sets = 2) {
  const parts = String(value ?? '').split(',');
  if (parts.length !== sets || !parts.every((p) => /^\d{1,3}$/.test(p))) return null;
  const q = parts.map(Number);
  return q.some((n) => n > 0) ? q : null;
}

/** [2, 1] -> 「SP-7 10巻セット ×2、SP-7 60巻セット ×1」 (sets with 0 left out). */
export function paperText(qty, names, sep = '、') {
  return (qty || []).map((n, i) => (n > 0 ? `SP-7 ${names[i]} ×${n}` : '')).filter(Boolean).join(sep);
}

/** The stored text back to "a,b"; an older single choice (「SP-7 10巻セット」) counts as one set. */
export function paperQtyOf(text, names) {
  if (!text) return '';
  const q = names.map((name) => {
    const m = String(text).match(new RegExp(`SP-7 ${name}(?: ×(\\d+))?`));
    return m ? Number(m[1] || 1) : 0;
  });
  return q.some((n) => n > 0) ? q.join(',') : '';
}
