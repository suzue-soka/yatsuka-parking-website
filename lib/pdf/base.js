// Shared drawing helpers for the site's A4 business documents (請求書, 納品書).
// Font: IPAゴシック (IPA Font License v1.0, assets/fonts), embedded as a subset.
import { PDFDocument, rgb } from 'pdf-lib';

export const NAVY = rgb(0, 0.22, 0.439); // #003870 (same as --navy)
export const GREY = rgb(0.357, 0.392, 0.447); // #5B6472
export const LINE = rgb(0.89, 0.906, 0.929); // #E3E7ED
export const INK = rgb(0.114, 0.153, 0.2);
export const PALE = rgb(0.953, 0.961, 0.973);
export const WHITE = rgb(1, 1, 1);

const A4 = [595.28, 841.89];
const M = 48; // page margin
// Japanese can break between any two characters, English between words.
const TOKEN = /\n|[　-鿿＀-￯]|[^\s　-鿿＀-￯]+\s*|\s+/g;

/**
 * New one-page A4 document with the letterhead drawn.
 * @param assets { font, logo, fontkit } — without fontkit a standard font is used (tests only, ASCII).
 */
export async function startDoc(assets, { title, author, headTitle = null }) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  doc.setAuthor(author);
  let font;
  if (assets.fontkit) {
    doc.registerFontkit(assets.fontkit);
    font = await doc.embedFont(assets.font, { subset: true });
  } else {
    font = await doc.embedFont(assets.standardFont);
  }
  let page = doc.addPage(A4);
  const W = A4[0];
  const right = W - M;

  const safe = (s) => (assets.fontkit ? String(s ?? '') : String(s ?? '').replace(/[^\x20-\x7E]/g, '?'));
  const width = (s, size) => font.widthOfTextAtSize(safe(s), size);
  const text = (s, x, y, size, color = INK, align = 'left') => {
    const str = safe(s);
    const w = font.widthOfTextAtSize(str, size);
    const xx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    page.drawText(str, { x: xx, y, size, font, color });
    return w;
  };
  const wrap = (s, size, maxW) => {
    const out = [];
    let cur = '';
    for (const tok of safe(s).match(TOKEN) || []) {
      if (tok === '\n') {
        out.push(cur.trimEnd());
        cur = '';
        continue;
      }
      if (cur && font.widthOfTextAtSize((cur + tok).trimEnd(), size) > maxW) {
        out.push(cur.trimEnd());
        cur = tok.trimStart();
      } else cur += tok;
    }
    out.push(cur.trimEnd());
    return out;
  };
  // Blank space right of the last letter's ink (pt). A right-aligned header ending in （…） has much more
  // than a figure, so headers are shifted by the difference to line up the visible letters (owner, 2026-12-08).
  const fk = assets.fontkit ? font.embedder?.font : null;
  const inkGap = (s, size) => {
    const last = [...safe(s)].at(-1);
    if (!last || typeof fk?.glyphForCodePoint !== 'function') return 0;
    const g = fk.glyphForCodePoint(last.codePointAt(0));
    return Number.isFinite(g?.bbox?.maxX) ? ((g.advanceWidth - g.bbox.maxX) / fk.unitsPerEm) * size : 0;
  };
  /** Right-aligned header whose ink ends where the ink of `ref` (a value of that column) ends. */
  const headRight = (s, x, y, size, color, ref, refSize) => text(s, x + inkGap(s, size) - (ref ? inkGap(ref, refSize) : 0), y, size, color, 'right');
  const hr = (y, color = LINE, thickness = 1, x1 = M, x2 = right) =>
    page.drawLine({ start: { x: x1, y }, end: { x: x2, y }, thickness, color });

  // Letterhead, then a thin rule. With headTitle (invoices, owner 2026-12-08): the title at the left and
  // the logo at the right, the title's letters vertically centred on the logo. Otherwise the logo at the left.
  let y = A4[1] - M;
  const h = assets.logoHeight || 23;
  const logoBottom = y - 34;
  if (assets.logo) {
    const img = await doc.embedPng(assets.logo);
    const w = (img.width / img.height) * h;
    page.drawImage(img, { x: headTitle ? right - w : M, y: logoBottom, width: w, height: h });
  }
  const headY = headTitle ? logoBottom + h / 2 - (headTitle.size || 26) * 0.38 : null;
  if (headTitle) {
    const size = headTitle.size || 26;
    // IPAゴシック: kanji ink spans about −0.12 to +0.88 of the size around the baseline.
    page.drawText(safe(headTitle.text), { x: M, y: headY, size, font, color: headTitle.color });
  }
  y -= 46;
  hr(y);
  y -= 34;

  const top = y;
  // Continue on a new page (long lists); returns the y to continue from.
  const newPage = () => {
    page = doc.addPage(A4);
    return A4[1] - M - 10;
  };
  return {
    doc,
    get page() {
      return page;
    },
    font, W, M, right, top, headY, text, headRight, wrap, width, hr, newPage,
  };
}

// Columns: item / quantity / unit price / amount. With unitFirst (driver and general invoices, owner
// 2026-12-03, as on 鈴江's paper invoices): item / unit price / quantity / amount; th follows the same order.
// Returns the y below the table.
export function itemTable(d, y, th, rows, money, { unitFirst = false } = {}) {
  const { text, headRight, wrap, hr, M, right } = d;
  const xQty = unitFirst ? right - 100 : right - 220;
  const xUnit = unitFirst ? right - 160 : right - 100;
  const xFirst = Math.min(xQty, xUnit);
  text(th[0], M + 4, y, 10, GREY);
  // Header letters line up with the figures of the first row (visible ink, not the text box).
  const r0 = rows[0] || {};
  const qtyRef = String(r0.quantity ?? '0');
  const unitRef = r0.unit_yen == null ? '—' : money(r0.unit_yen);
  const amtRef = r0.amount_yen == null ? '—' : money(r0.amount_yen);
  headRight(th[1], unitFirst ? xUnit : xQty, y, 10, GREY, unitFirst ? unitRef : qtyRef, 10.5);
  headRight(th[2], unitFirst ? xQty : xUnit, y, 10, GREY, unitFirst ? qtyRef : unitRef, 10.5);
  headRight(th[3], right - 4, y, 10, GREY, amtRef, 10.5);
  y -= 8;
  hr(y, NAVY, 1);
  y -= 18;
  for (const r of rows) {
    text(String(r.quantity ?? ''), xQty, y, 10.5, INK, 'right');
    text(r.unit_yen == null ? '—' : money(r.unit_yen), xUnit, y, 10.5, INK, 'right');
    text(r.amount_yen == null ? '—' : money(r.amount_yen), right - 4, y, 10.5, INK, 'right');
    for (const line of wrap(r.description, 10.5, (unitFirst ? xFirst - 80 : xQty - 60) - M)) {
      text(line, M + 4, y, 10.5);
      y -= 15;
    }
    for (const sub of r.sub || []) {
      text(sub, M + 14, y, 9.5, GREY);
      y -= 14;
    }
    y -= 4;
    hr(y + 8);
    y -= 8;
  }
  return y;
}
