// 代替機 貸出・返却確認書 (owner, 2026-12-22): handover and return receipt of a loaner machine, A4, Japanese.
// One sheet, printed twice (鈴江保管用 / 店舗様控え). The shop stamps it when it receives the loaner, and both
// sides stamp the return area when 鈴江 collects it. Model and serial number come from the loaner register.
import { PDFDocument } from 'pdf-lib';
import { onbText } from '@/lib/content/onboarding';
import { startDoc, NAVY, GREY, INK, LINE, PALE, WHITE } from '@/lib/pdf/base';
import { drawSeal } from '@/lib/invoice-pdf';

export const RECEIPT_COPIES = ['鈴江保管用', '店舗様控え'];

// Owner's text, 2026-12-26 ("si"), with the line break after 【ご注意】.
export const COVER_NOTICE = [
  '【ご注意】',
  'カバー付きのボタンは貴店対象外の割引設定のため、押さないようお願いいたします。万が一発行・使用された場合、その割引分はご請求の対象となります。',
];

const jaDate = (iso) => {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  return y ? `${y}年${m}月${d}日` : '';
};

async function onePage(loan, assets, copy) {
  const I = onbText('ja').invoice;
  const d = await startDoc({ ...assets, logoHeight: 14 }, { title: `代替機 貸出・返却確認書 ${loan.doc_no}`, author: I.issuer });
  const { page, text, wrap, width, M, W, right } = d;
  const top = d.top;

  // Copy label, document number and issue date (lending day), top right.
  const cw = width(copy, 10) + 16;
  page.drawRectangle({ x: right - cw, y: top + 50, width: cw, height: 18, borderColor: NAVY, borderWidth: 1, color: WHITE });
  text(copy, right - 8, top + 55, 10, NAVY, 'right');
  text(`文書番号 ${loan.doc_no}`, right, top + 14, 9.5, GREY, 'right');
  text(`発行日 ${jaDate(loan.lent_on)}`, right, top, 9.5, GREY, 'right');

  // Title, letter-spaced.
  const title = '代替機　貸出・返却確認書';
  const ts = 17;
  const gap = 5;
  const tw = [...title].reduce((s, c) => s + width(c, ts) + gap, -gap);
  let tx = W / 2 - tw / 2;
  let y = top - 40;
  for (const c of title) {
    text(c, tx, y, ts, NAVY);
    tx += width(c, ts) + gap;
  }

  // Shop (left) and issuer with the company seal (right).
  y -= 46;
  const sealTop = y;
  for (const l of wrap(`${loan.shop_name}　御中`, 12.5, W / 2 - M)) {
    text(l, M, y, 12.5);
    y -= 18;
  }
  text(I.issuer, right - 24, sealTop, 11, INK, 'right');
  text(I.issuerAddress, right - 24, sealTop - 17, 10, INK, 'right');
  await drawSeal(d, assets, sealTop, { nameOnly: true });
  y = Math.min(y, sealTop - 17) - 62;

  for (const l of wrap('提携店舗利用契約約款第16条にもとづき、貴店のQR割引発券機の修理期間中、当社の代替機を下記のとおりお貸しします。', 10.5, W - 2 * M)) {
    text(l, M, y, 10.5);
    y -= 18;
  }
  y -= 8;
  text('記', W / 2, y, 10.5, INK, 'center');
  y -= 12;

  // Items table.
  const rows = [
    ['提携店舗ID', loan.partner_code || ''],
    ['品名', 'QR割引発券機（代替機）'],
    ['型式', loan.model || ''],
    ['製造番号', loan.serial_no || ''],
    ['貸出日', jaDate(loan.lent_on)],
    ['貸出期間', '貸出日から30日以内（約款第16条）'],
  ];
  const rh = 22;
  const lw = 100;
  for (const [k, v] of rows) {
    page.drawRectangle({ x: M, y: y - rh, width: lw, height: rh, color: PALE });
    page.drawRectangle({ x: M, y: y - rh, width: W - 2 * M, height: rh, borderColor: LINE, borderWidth: 1 });
    page.drawLine({ start: { x: M + lw, y }, end: { x: M + lw, y: y - rh }, thickness: 1, color: LINE });
    text(k, M + 8, y - 15, 10);
    text(v, M + lw + 8, y - 15, 10);
    y -= rh;
  }
  y -= 16;
  text('以上', right, y, 10.5, INK, 'right');
  y -= 24;

  // Covered button notice (owner, 2026-12-26, his approved wording): only when the shop does not use one of the
  // loaner's buttons. A loan covers both buttons, so a ticket from the covered one is billed too.
  if (loan.coverNotice) {
    text(COVER_NOTICE[0], M, y, 10, INK);
    y -= 16;
    for (const l of wrap(COVER_NOTICE[1], 10, W - 2 * M)) {
      text(l, M, y, 10, INK);
      y -= 16;
    }
    y -= 10;
  }

  // 1 handover, 2 return: navy bar, then text with two stamp boxes on the right.
  const section = (head, lines, stamps) => {
    page.drawRectangle({ x: M, y: y - 18, width: W - 2 * M, height: 18, color: NAVY });
    text(head, M + 8, y - 13, 10.5, WHITE);
    y -= 18;
    const h = 62;
    const sw = 54;
    page.drawRectangle({ x: M, y: y - h, width: W - 2 * M, height: h, borderColor: LINE, borderWidth: 1 });
    stamps.forEach((s, i) => {
      const x = right - sw * (stamps.length - i);
      page.drawLine({ start: { x, y }, end: { x, y: y - h }, thickness: 1, color: LINE });
      s.forEach((t, j) => text(t, x + sw / 2, y - h / 2 - 3 + ((s.length - 1) / 2 - j) * 10, 7.5, GREY, 'center'));
    });
    lines.forEach((l, i) => text(l, M + 8, y - 16 - i * 19, 10));
    y -= h + 16;
  };
  section('1　お渡し（貸出時）', ['上記の代替機を受け取りました。', '受領日　　　　　年　　　月　　　日', 'ご担当者名（署名）'], [['店舗印'], ['鈴江', '担当印']]);
  section('2　ご返却（引取時）', ['上記の代替機の返却を受けました。', '返却日　　　　　年　　　月　　　日', '状態　□ 異常なし　□ 異常あり（　　　　　　　　　　　　）'], [['店舗印'], ['鈴江', '受領印']]);

  text('この確認書は2部作成し、貴店と当社で1部ずつ保管します。返却時は両方の控えに押印します。', M, y + 2, 8.5, GREY);
  return d.doc;
}

/**
 * @param loan { doc_no, lent_on, shop_name, partner_code, model, serial_no, coverNotice }
 * @returns PDF bytes with one page per copy.
 */
export async function loanerReceiptPdf(loan, assets) {
  const out = await PDFDocument.create();
  out.setTitle(`代替機 貸出・返却確認書 ${loan.doc_no}`);
  out.setAuthor(onbText('ja').invoice.issuer);
  for (const copy of RECEIPT_COPIES) {
    const one = await onePage(loan, assets, copy);
    const [p] = await out.copyPages(one, [0]);
    out.addPage(p);
  }
  return out.save();
}
