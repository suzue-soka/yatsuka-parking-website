// Print file for a partner's sticker on the car park map sign (owner, 2026-12-16): page 1 the card at its
// real size, 170 x 110 mm, with crop marks and 3 mm bleed; page 2 a map with the car park and the shop's
// pin from its address, as a guide for where the number goes on the sign. Same layout as the site's card
// (components/SignSheet.js), drawn in its 680 x 440 units (1 unit = 0.25 mm).
import { PDFDocument, rgb } from 'pdf-lib';
import qrcode from 'qrcode-generator';
import { LOGO_BOX } from './logo-print.js';
import { AREA_RATIO, AREA_Z, areaPx, areaSpot } from './map-tiles.js';
import { benefitItems, hoursRows, hoursSize, offerSizes, fitSize, condLines } from './sign-card.js';

const MM = 72 / 25.4;
const U = 0.25 * MM; // one card unit in pt
const A4 = [595.28, 841.89];
const NAVY = rgb(0, 0.2196, 0.4392); // #003870, the site navy (--navy), same as the card on the site
const RED = rgb(0.769, 0.086, 0.11);
const INK = rgb(0.067, 0.067, 0.067);
const GREY = rgb(0.3, 0.3, 0.3);
const WHITE = rgb(1, 1, 1);

// The car park (埼玉県草加市瀬崎1-7-20, GSI address search 2026-12-16)
export const CAR_PARK = { lat: 35.814846, lng: 139.803482 };

/** Number on the map pin: P001 -> 1; '–' without a Partner ID. */
const pinNumber = (code) => {
  const d = String(code || '').replace(/\D/g, '');
  return d ? String(Number(d)) : '–';
};

/** Rounded rectangle as an SVG path in card units. */
const rrect = (x, y, w, h, r) => `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;

/** Address -> { lat, lng, title } from GSI's address search, or null. */
export async function geocode(address, fetchFn = fetch) {
  const q = String(address || '').trim();
  if (!q) return null;
  try {
    const res = await fetchFn(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(8000) });
    const list = await res.json();
    const c = list?.[0]?.geometry?.coordinates;
    // title = the address the search matched, so admin sees whether the pin is exact or only the district
    return Array.isArray(c) ? { lat: c[1], lng: c[0], title: String(list[0]?.properties?.title || '') } : null;
  } catch {
    return null;
  }
}

/** Web Mercator pixel position at zoom z (256 px tiles). */
const px = (lat, lng, z) => {
  const n = 256 * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * n, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n };
};

/**
 * The PDF. `partner` = { partner_code, name, address, website }, `sheet` = the saved sign sheet,
 * `logo` = image bytes (PNG/JPEG) or null, `shop` = { lat, lng } or null, `tiles(z, x, y)` -> PNG bytes or null.
 */
export async function stickerPdf({ partner, sheet, logo, logoType, logoBg = null, websiteUrl, shop, tiles, assets, today }) {
  const doc = await PDFDocument.create();
  doc.setTitle(`周辺案内地図 店舗カード ${partner.partner_code || ''}`);
  doc.setAuthor('株式会社鈴江');
  doc.registerFontkit(assets.fontkit);
  const font = await doc.embedFont(assets.font, { subset: true });
  // The card in the site's typeface, Noto Sans JP, at the weights the site uses (owner, 2026-12-22: the
  // sticker must look like the card on the site); IPAゴシック when the Noto files are not there
  const noto = {};
  for (const w of [400, 500, 700, 900]) noto[w] = assets.noto?.[w] ? await doc.embedFont(assets.noto[w], { subset: true }) : null;
  const face = (w) => noto[w] || font;
  const CQ = 6.8; // one percent of the card's width (cqw on the site) in card units
  const pin = pinNumber(partner.partner_code);
  const name = sheet?.name || partner.name || '';

  // ---------- Page 1: the card ----------
  const page = doc.addPage(A4);
  const trimX = 20 * MM;
  const trimTop = A4[1] - 60 * MM;
  const W = 680;
  const H = 440;
  // card units -> page pt (origin top-left of the trim box)
  const X = (u) => trimX + u * U;
  const Y = (u) => trimTop - u * U;
  const path = (d, opts) => page.drawSvgPath(d, { x: trimX, y: trimTop, scale: U, ...opts });
  // Card text is navy, like the frames (owner, 2026-12-22)
  // `weight` as on the site (400, 500, 700, 900); true = 700
  const text = (s, x, yBase, size, color = NAVY, align = 'left', weight = 400) => {
    const wt = weight === true ? 700 : weight || 400;
    const f = face(wt);
    const str = String(s ?? '');
    const w = f.widthOfTextAtSize(str, size * U);
    const xx = align === 'center' ? X(x) - w / 2 : align === 'right' ? X(x) - w : X(x);
    page.drawText(str, { x: xx, y: Y(yBase), size: size * U, font: f, color });
    // IPAゴシック has one weight: without Noto, bold is drawn twice, a hair apart
    if (f === font && wt >= 700) page.drawText(str, { x: xx + 0.25, y: Y(yBase), size: size * U, font, color });
    return w / U;
  };
  const fit = (s, maxW, max, weight = 400) => Math.min(max, maxW / Math.max(face(weight).widthOfTextAtSize(String(s || ''), 1) / U, 0.001));
  // Baseline of a line of `size` in a line box of `lh` that starts at `top` (Noto: ascent 1.16, descent 0.288)
  const base = (top, size, lh) => top + ((lh - 1.448) / 2 + 1.16) * size;

  // Header and notes outside the card
  const head = (s, y, size, color = INK) => page.drawText(s, { x: 15 * MM, y: A4[1] - y * MM, size, font, color });
  head('周辺案内地図 店舗カード（ステッカー入稿用）', 16, 14, NAVY);
  head(`${partner.partner_code || '提携店舗ID未発行'}　${partner.name || ''}　／　仕上がりサイズ W170 × H110 mm（原寸）・塗り足し 3 mm`, 23, 9, GREY);
  head(`出力日 ${today}`, 28, 9, GREY); // own line, so a long shop name never pushes it off the page (owner, 2026-12-22)

  // Bleed (white) and the outer line of the bleed
  page.drawRectangle({ x: trimX - 3 * MM, y: trimTop - (110 + 3) * MM, width: 176 * MM, height: 116 * MM, color: WHITE, borderColor: RED, borderWidth: 0.3, borderDashArray: [2, 2] });
  // Crop marks (トンボ) at the four corners, 3 mm off the trim, 10 mm long
  const mark = (x1, y1, x2, y2) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.3, color: rgb(0, 0, 0) });
  for (const cx of [trimX, trimX + 170 * MM]) {
    for (const cy of [trimTop, trimTop - 110 * MM]) {
      const sx = cx === trimX ? -1 : 1;
      const sy = cy === trimTop ? 1 : -1;
      mark(cx + sx * 3 * MM, cy, cx + sx * 13 * MM, cy);
      mark(cx, cy + sy * 3 * MM, cx, cy + sy * 13 * MM);
    }
  }

  // Pin
  path(`M50 34A36 36 0 1 1 49.99 34Z`, { borderColor: NAVY, borderWidth: 5 * U, color: WHITE });
  path('M41 105L59 105L50 118Z', { color: NAVY });
  text(pin, 50, 83, 36, NAVY, 'center');
  // Name box: the logo, or the name
  // A logo cut from a flat background gets that colour over the whole box (owner, 2026-12-22, option 2)
  const boxFill = logo && logoBg ? rgb(logoBg[0] / 255, logoBg[1] / 255, logoBg[2] / 255) : WHITE;
  path(rrect(100, 14, 566, 112, 12), { borderColor: NAVY, borderWidth: 3 * U, color: boxFill });
  let logoDone = false;
  if (logo) {
    try {
      const img = logoType === 'jpeg' ? await doc.embedJpg(logo) : await doc.embedPng(logo);
      const bw = LOGO_BOX.w;
      const bh = LOGO_BOX.h;
      const k = Math.min(bw / img.width, bh / img.height);
      const w = img.width * k;
      const h = img.height * k;
      page.drawImage(img, { x: X(100 + 6 + (bw - w) / 2), y: Y(14 + 6 + (bh + h) / 2), width: w * U, height: h * U });
      logoDone = true;
    } catch {
      logoDone = false;
    }
  }
  if (!logoDone) {
    const ns = fit(name, 530, 5 * CQ, 700);
    text(name, 383, base(14 + 56 - ns * 0.724, ns, 1.448), ns, NAVY, 'center', 700);
  }

  // Body box, white throughout, laid out like the site's card (components/SignSheet.js, app/globals.css;
  // sizes in cqw x 6.8): details and the discount heading on the first row, the hours and the closed days
  // below on the left, the discounts on the right; no inner lines (owner, 2026-12-22)
  const qrOn = Boolean(websiteUrl);
  const whoSize = 3.4 * CQ;
  const rowTop = 136 + 3; // inside the body's top line
  const contentH = Math.max(2 * whoSize * 1.3, qrOn ? 10 * CQ : 0);
  const lineTop = rowTop + 1.5 * CQ + contentH + 1 * CQ; // where the first row ends
  const lineBottom = lineTop;
  path(rrect(14, 136, 652, 290, 12), { color: WHITE });
  path(rrect(14, 136, 652, 290, 12), { borderColor: NAVY, borderWidth: 3 * U });
  const headSize = 3.6 * CQ;
  text('施設ご来店お客様', 546, base((rowTop + lineTop) / 2 - (headSize * 1.448) / 2, headSize, 1.448), headSize, NAVY, 'center', 700);

  // Discounts: centred between the line and the bottom, gap 1.2 cqw, line height 1.2
  const items = benefitItems(sheet?.benefit);
  const sz = offerSizes(items);
  const label = sz.label * CQ;
  const cond = sz.cond * CQ;
  const gap = 1.2 * CQ;
  const blockH = items.reduce((a, i) => a + label * 1.2 + (i.cond ? cond * 1.2 * condLines(i.cond).length : 0), 0) + gap * Math.max(items.length - 1, 0);
  let iy = lineBottom + (423 - lineBottom - blockH) / 2;
  for (const i of items) {
    if (i.cond) {
      for (const t of condLines(i.cond)) {
        text(t, 546, base(iy, cond, 1.2), cond, NAVY, 'center', 500);
        iy += cond * 1.2;
      }
    }
    text(i.label, 546, base(iy, label, 1.2), label, NAVY, 'center', 900);
    iy += label * 1.2 + gap;
  }

  // Details: QR, business, phone (line height 1.3, centred on the QR when there is one)
  let tx = 17 + 2 * CQ;
  if (qrOn) {
    const qr = qrcode(0, 'M');
    qr.addData(websiteUrl);
    qr.make();
    const n = qr.getModuleCount();
    const side = 10 * CQ;
    const qx = tx;
    const qy = rowTop + 1.5 * CQ;
    const cell = side / (n + 4);
    page.drawRectangle({ x: X(qx), y: Y(qy + side), width: side * U, height: side * U, color: WHITE });
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) page.drawRectangle({ x: X(qx + (c + 2) * cell), y: Y(qy + (r + 3) * cell), width: cell * U + 0.05, height: cell * U + 0.05, color: rgb(0, 0, 0) });
    tx += side + 1.8 * CQ;
  }
  const whoW = 426 - 2 * CQ - tx;
  const textTop = (rowTop + lineTop) / 2 - whoSize * 1.3;
  const wx = (tx + 426 - 2 * CQ) / 2;
  text(sheet?.line || '', wx, base(textTop, whoSize, 1.3), Math.min(whoSize, fit(sheet?.line, whoW, whoSize)), NAVY, 'center');
  const phone = sheet?.phone ? `☎ ${sheet.phone}` : '';
  text(phone, wx, base(textTop + whoSize * 1.3, whoSize, 1.3), Math.min(whoSize, fit(phone, whoW, whoSize)), NAVY, 'center');

  // Closed days: bold, red, centred, 1.5 cqw above the bottom
  const closed = `定休日：${sheet?.closed || 'なし'}`;
  const cs = fitSize(`定休日：${sheet?.closed || 'なし'}`, 52, 3.5) * CQ;
  const closedTop = 423 - 1.5 * CQ - cs * 1.448;
  text(closed, 220, base(closedTop, cs, 1.448), cs, RED, 'center', 700);

  // Hours: rows of days and times, line height 1.3, centred between the line and the closed days
  const rows = hoursRows(sheet?.hours);
  const hs = hoursSize(rows) * CQ;
  const hf = face(400);
  const dayW = Math.max(0, ...rows.filter((r) => r.wide == null && r.day).map((r) => hf.widthOfTextAtSize(r.day, hs * U) / U));
  const timeW = Math.max(0, ...rows.filter((r) => r.wide == null).map((r) => hf.widthOfTextAtSize(r.time, hs * U) / U));
  const gridW = dayW + (dayW ? hs * 0.7 : 0) + timeW;
  const cx = (17 + 426) / 2;
  const gx = cx - gridW / 2;
  const areaTop = lineBottom + 0.4 * CQ;
  let hy = areaTop + (closedTop - areaTop - rows.length * hs * 1.3) / 2;
  for (const r of rows) {
    const b = base(hy, hs, 1.3);
    if (r.wide != null) text(r.wide, cx, b, Math.min(hs, fit(r.wide, 52 * CQ, hs)), NAVY, 'center');
    else {
      if (r.day) text(r.day, gx + dayW, b, hs, NAVY, 'right');
      text(r.time, gx + dayW + (dayW ? hs * 0.7 : 0), b, hs);
    }
    hy += hs * 1.3;
  }

  page.drawText('・トンボの内側の線が仕上がり（カット）位置です。赤い点線は塗り足し（3 mm）です。', { x: trimX, y: trimTop - 128 * MM, size: 8.5, font, color: GREY });
  page.drawText('・ロゴは別添の元ファイルもご利用ください。地図上の番号ピンの位置は2ページ目をご覧ください。', { x: trimX, y: trimTop - 133 * MM, size: 8.5, font, color: GREY });

  // ---------- Page 2: where the pin goes ----------
  const p2 = doc.addPage(A4);
  const h2 = (s, y, size, color = INK) => p2.drawText(s, { x: 15 * MM, y: A4[1] - y * MM, size, font, color });
  // One static map (owner, 2026-12-22 "+++"): the same area as on the admin partner page (lib/map-tiles.js,
  // about 800 m wide, centred on the car park, the same tiles), so every shop's sheet has the same scale. A shop
  // outside the area gets a note, no pin.
  const mx = 20 * MM;
  const mw = 170 * MM;
  const mh = mw * AREA_RATIO;
  const mTop = A4[1] - 40 * MM;
  const z = AREA_Z;
  const area = areaPx(z);
  const c = px(CAR_PARK.lat, CAR_PARK.lng, z);
  const left = c.x - area.w / 2;
  const top = c.y - area.h / 2;
  const k = mw / area.w; // PDF points per world pixel
  const toPage = (p) => ({ x: mx + (p.x - left) * k, y: mTop - (p.y - top) * k });
  for (let ty = Math.floor(top / 256); ty <= Math.floor((top + area.h) / 256); ty += 1) {
    for (let tx2 = Math.floor(left / 256); tx2 <= Math.floor((left + area.w) / 256); tx2 += 1) {
      const bytes = await tiles(z, tx2, ty);
      if (!bytes) continue;
      try {
        const img = await doc.embedPng(bytes);
        const o = toPage({ x: tx2 * 256, y: ty * 256 });
        p2.drawImage(img, { x: o.x, y: o.y - 256 * k, width: 256 * k, height: 256 * k });
      } catch {
        // A tile that is not a PNG is left out
      }
    }
  }
  // White frame over the tiles outside the map area
  p2.drawRectangle({ x: 0, y: mTop, width: A4[0], height: A4[1] - mTop, color: WHITE });
  p2.drawRectangle({ x: 0, y: 0, width: A4[0], height: mTop - mh, color: WHITE });
  p2.drawRectangle({ x: 0, y: 0, width: mx, height: A4[1], color: WHITE });
  p2.drawRectangle({ x: mx + mw, y: 0, width: A4[0] - mx - mw, height: A4[1], color: WHITE });
  const tag = (p, s, color) => {
    const q = toPage(p);
    const w = font.widthOfTextAtSize(s, 11) + 12;
    p2.drawCircle({ x: q.x, y: q.y, size: 3, color });
    p2.drawRectangle({ x: q.x - w / 2, y: q.y + 5, width: w, height: 17, color });
    p2.drawText(s, { x: q.x - w / 2 + 6, y: q.y + 10, size: 11, font, color: WHITE });
  };
  tag(c, 'P 駐車場', NAVY);
  const inArea = areaSpot(shop, AREA_Z);
  if (inArea) tag(px(shop.lat, shop.lng, z), `${pin} ${name}`, rgb(0.91, 0.455, 0.173));
  const where = !shop
    ? '住所から地図の位置が見つかりませんでした。所在地をご確認ください。'
    : inArea
      ? `地図の位置：${shop.title || ''}（所在地から検索）`
      : `店舗の位置（${shop.title || ''}）は、地図の範囲（駐車場から約400 m）の外です。`;
  p2.drawRectangle({ x: mx, y: mTop - mh, width: mw, height: mh, borderColor: GREY, borderWidth: 0.5 });
  h2('周辺案内地図 ピン位置（貼付位置の目安）', 16, 14, NAVY);
  h2(`${partner.partner_code || '提携店舗ID未発行'}　${partner.name || ''}　ピン番号「${pin}」`, 23, 9, GREY);
  h2(`所在地：${partner.address || ''}（申込時の住所）　／　P＝谷塚駅東口共同駐車場`, 28, 9, GREY);

  p2.drawText(where, { x: mx, y: mTop - mh - 7 * MM, size: 9, font, color: inArea ? INK : RED });
  p2.drawText('・この地図は住所の位置確認用です。看板の地図はイラストのため、同じ道路・建物を目安にピンを貼ってください。', { x: mx, y: mTop - mh - 13 * MM, size: 8.5, font, color: GREY });
  p2.drawText('出典：地理院タイル（国土地理院）', { x: mx, y: mTop - mh - 18 * MM, size: 8.5, font, color: GREY });

  return doc.save();
}
