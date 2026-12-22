// Print file for a partner's sticker on the car park map sign (owner, 2026-12-16): page 1 the card at its
// real size, 170 x 110 mm, with crop marks and 3 mm bleed; page 2 a map with the car park and the shop's
// pin from its address, as a guide for where the number goes on the sign. Same layout as the site's card
// (components/SignSheet.js), drawn in its 680 x 440 units (1 unit = 0.25 mm).
import { PDFDocument, rgb } from 'pdf-lib';
import qrcode from 'qrcode-generator';
import { benefitItems, hoursRows, emWidth } from './sign-card.js';

const MM = 72 / 25.4;
const U = 0.25 * MM; // one card unit in pt
const A4 = [595.28, 841.89];
const NAVY = rgb(0.161, 0.247, 0.431); // #293f6e, the sign's navy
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

/** Address -> { lat, lng } from GSI's address search, or null. */
export async function geocode(address, fetchFn = fetch) {
  const q = String(address || '').trim();
  if (!q) return null;
  try {
    const res = await fetchFn(`https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(8000) });
    const list = await res.json();
    const c = list?.[0]?.geometry?.coordinates;
    return Array.isArray(c) ? { lat: c[1], lng: c[0] } : null;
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
  const text = (s, x, yBase, size, color = NAVY, align = 'left', bold = false) => {
    const str = String(s ?? '');
    const w = font.widthOfTextAtSize(str, size * U);
    const xx = align === 'center' ? X(x) - w / 2 : align === 'right' ? X(x) - w : X(x);
    page.drawText(str, { x: xx, y: Y(yBase), size: size * U, font, color });
    // IPAゴシック has one weight: bold is drawn twice, a hair apart
    if (bold) page.drawText(str, { x: xx + 0.25, y: Y(yBase), size: size * U, font, color });
    return w / U;
  };
  const fit = (s, maxW, max) => Math.min(max, maxW / Math.max(font.widthOfTextAtSize(String(s || ''), 1) / U, 0.001));

  // Header and notes outside the card
  const head = (s, y, size, color = INK) => page.drawText(s, { x: 15 * MM, y: A4[1] - y * MM, size, font, color });
  head('周辺案内地図 店舗カード（ステッカー入稿用）', 16, 14, NAVY);
  head(`${partner.partner_code || '提携店舗ID未発行'}　${partner.name || ''}　／　仕上がりサイズ W170 × H110 mm（原寸）・塗り足し 3 mm　／　出力日 ${today}`, 23, 9, GREY);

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
      const bw = 554;
      const bh = 100;
      const k = Math.min(bw / img.width, bh / img.height);
      const w = img.width * k;
      const h = img.height * k;
      page.drawImage(img, { x: X(100 + 6 + (bw - w) / 2), y: Y(14 + 6 + (bh + h) / 2), width: w * U, height: h * U });
      logoDone = true;
    } catch {
      logoDone = false;
    }
  }
  if (!logoDone) text(name, 383, 84, fit(name, 530, 40), NAVY, 'center', true);

  // Body box, white throughout; the discount heading in navy on white, above one line across the box at the
  // height of the line under the business and phone (owner, 2026-12-22)
  path(rrect(14, 136, 652, 290, 12), { color: WHITE });
  path(rrect(14, 136, 652, 290, 12), { borderColor: NAVY, borderWidth: 3 * U });
  page.drawLine({ start: { x: X(426), y: Y(136) }, end: { x: X(426), y: Y(426) }, thickness: 3 * U, color: NAVY });
  text('施設ご来店お客様', 546, 190, 24, NAVY, 'center', true);

  const items = benefitItems(sheet?.benefit);
  const big = items.length > 2 ? 27 : 34;
  const label = Math.min(big, ...items.map((i) => fit(i.label, 220, big)));
  const cond = Math.min(15, ...items.filter((i) => i.cond).map((i) => fit(i.cond, 224, 15)));
  const gap = 8;
  const blockH = items.reduce((a, i) => a + label * 1.15 + (i.cond ? cond * 1.25 : 0), 0) + gap * Math.max(items.length - 1, 0);
  let iy = 226 + (200 - blockH) / 2;
  for (const i of items) {
    if (i.cond) {
      iy += cond * 1.25;
      text(i.cond, 546, iy - cond * 0.2, cond, NAVY, 'center');
    }
    iy += label * 1.15;
    text(i.label, 546, iy - label * 0.18, label, NAVY, 'center', true);
    iy += gap;
  }

  // Details: QR, business, phone
  let tx = 30;
  if (websiteUrl) {
    const qr = qrcode(0, 'M');
    qr.addData(websiteUrl);
    qr.make();
    const n = qr.getModuleCount();
    const cell = 60 / n;
    path(rrect(28, 148, 68, 68, 4), { borderColor: NAVY, borderWidth: 2 * U, color: WHITE });
    for (let r = 0; r < n; r += 1) for (let c = 0; c < n; c += 1) if (qr.isDark(r, c)) page.drawRectangle({ x: X(32 + c * cell), y: Y(152 + (r + 1) * cell), width: cell * U + 0.05, height: cell * U + 0.05, color: rgb(0, 0, 0) });
    tx = 108;
  }
  const whoW = 410 - tx;
  text(sheet?.line || '', tx, 178, fit(sheet?.line, whoW, 23));
  const phone = sheet?.phone ? `☎ ${sheet.phone}` : '';
  text(phone, tx, 208, fit(phone, whoW, 23));
  page.drawLine({ start: { x: X(14), y: Y(226) }, end: { x: X(666), y: Y(226) }, thickness: 3 * U, color: NAVY });

  // Hours: rows of days and times, centred in their area
  const rows = hoursRows(sheet?.hours);
  const across = Math.max(1, ...rows.map((r) => (r.wide != null ? emWidth(r.wide) : emWidth(r.day) + (r.day ? 0.7 : 0) + emWidth(r.time))));
  const hs = Math.min(34, 360 / across, 150 / (Math.max(rows.length, 1) * 1.3));
  const dayW = Math.max(0, ...rows.filter((r) => r.wide == null && r.day).map((r) => font.widthOfTextAtSize(r.day, hs * U) / U));
  const timeW = Math.max(0, ...rows.filter((r) => r.wide == null).map((r) => font.widthOfTextAtSize(r.time, hs * U) / U));
  const gridW = dayW + (dayW ? hs * 0.7 : 0) + timeW;
  const gx = 220 - gridW / 2;
  let hy = 232 + (158 - rows.length * hs * 1.3) / 2;
  for (const r of rows) {
    hy += hs * 1.3;
    const base = hy - hs * 0.3;
    if (r.wide != null) text(r.wide, 220, base, Math.min(hs, fit(r.wide, 370, hs)), NAVY, 'center');
    else {
      if (r.day) text(r.day, gx + dayW, base, hs, NAVY, 'right');
      text(r.time, gx + dayW + (dayW ? hs * 0.7 : 0), base, hs);
    }
  }
  const closed = `定休日：${sheet?.closed || 'なし'}`;
  text(closed, 220, 412, fit(closed, 370, 24), RED, 'center', true);

  page.drawText('・トンボの内側の線が仕上がり（カット）位置です。赤い点線は塗り足し（3 mm）です。', { x: trimX, y: trimTop - 128 * MM, size: 8.5, font, color: GREY });
  page.drawText('・ロゴは別添の元ファイルもご利用ください。地図上の番号ピンの位置は2ページ目をご覧ください。', { x: trimX, y: trimTop - 133 * MM, size: 8.5, font, color: GREY });

  // ---------- Page 2: where the pin goes ----------
  const p2 = doc.addPage(A4);
  const h2 = (s, y, size, color = INK) => p2.drawText(s, { x: 15 * MM, y: A4[1] - y * MM, size, font, color });
  const mx = 20 * MM;
  const mw = 170 * MM;
  const mh = 150 * MM;
  const mTop = A4[1] - 40 * MM;
  if (shop) {
    const tileMM = 40; // a 256 px tile drawn 40 mm wide
    const pxMM = tileMM / 256;
    let z = 18;
    for (; z > 12; z -= 1) {
      const a = px(shop.lat, shop.lng, z);
      const b = px(CAR_PARK.lat, CAR_PARK.lng, z);
      if (Math.abs(a.x - b.x) * pxMM < 120 && Math.abs(a.y - b.y) * pxMM < 100) break;
    }
    const a = px(shop.lat, shop.lng, z);
    const b = px(CAR_PARK.lat, CAR_PARK.lng, z);
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2;
    const left = cx - 85 / pxMM;
    const top = cy - 75 / pxMM;
    const toPage = (p) => ({ x: mx + (p.x - left) * pxMM * MM, y: mTop - (p.y - top) * pxMM * MM });
    for (let ty = Math.floor(top / 256); ty <= Math.floor((top + 150 / pxMM) / 256); ty += 1) {
      for (let tx2 = Math.floor(left / 256); tx2 <= Math.floor((left + 170 / pxMM) / 256); tx2 += 1) {
        const bytes = await tiles(z, tx2, ty);
        if (!bytes) continue;
        try {
          const img = await doc.embedPng(bytes);
          const o = toPage({ x: tx2 * 256, y: ty * 256 });
          p2.drawImage(img, { x: o.x, y: o.y - tileMM * MM, width: tileMM * MM, height: tileMM * MM });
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
    tag(b, 'P 駐車場', NAVY);
    tag(a, `${pin} ${name}`, rgb(0.91, 0.455, 0.173));
  } else {
    p2.drawText('住所から地図の位置を取得できませんでした。所在地をご確認ください。', { x: mx + 6 * MM, y: mTop - 20 * MM, size: 11, font, color: RED });
  }
  p2.drawRectangle({ x: mx, y: mTop - mh, width: mw, height: mh, borderColor: GREY, borderWidth: 0.5 });
  h2('周辺案内地図 ピン位置（貼付位置の目安）', 16, 14, NAVY);
  h2(`${partner.partner_code || '提携店舗ID未発行'}　${partner.name || ''}　ピン番号「${pin}」`, 23, 9, GREY);
  h2(`所在地：${partner.address || ''}（申込時の住所）　／　P＝谷塚駅東口共同駐車場`, 28, 9, GREY);

  p2.drawText('・この地図は住所の位置確認用です。看板の地図はイラストのため、同じ道路・建物を目安にピンを貼ってください。', { x: mx, y: mTop - mh - 7 * MM, size: 8.5, font, color: GREY });
  p2.drawText('出典：地理院タイル（国土地理院）', { x: mx, y: mTop - mh - 12 * MM, size: 8.5, font, color: GREY });

  return doc.save();
}
