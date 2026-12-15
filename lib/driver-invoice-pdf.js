// PDF of a driver invoice (DR…), A4, Japanese — owner, 2026-12-02. Same layout and fixed notes as the
// gate-bar invoices 鈴江 has sent since 2017 (請求書番号, 発行日, ご請求金額（消費税込）, お支払い期限,
// 項目/単価/数量/金額, 小計・消費税・合計, お振込先, two notes). Also used for general invoices (GN…).
import { onbText } from '@/lib/content/onboarding';
import { yen } from '@/lib/dates';
import { startDoc, itemTable, NAVY, GREY, INK, PALE, WHITE } from '@/lib/pdf/base';
import { drawSeal } from '@/lib/invoice-pdf';

const NOTES = [
  '※請求明細をご確認のうえ、お支払い期限までに上記口座へお振込をお願いいたします。',
  '※お振込手数料はお客様にてご負担をお願いいたします。',
];

export async function driverInvoicePdf(inv, assets) {
  const I = onbText('ja').invoice;
  const Y = (n) => `${yen(n)}円`;
  const d = await startDoc(assets, { title: `請求書 ${inv.invoice_no}`, author: I.issuer, headTitle: { text: '請求書', color: NAVY } });
  const { page, text, wrap, M, W, right } = d;
  let y = d.top;

  // Same layout as every invoice (INVOICE_LAYOUT, owner 2026-12-08): title left of the logo, 領収済み/取消 beside it.
  if (inv.status === 'cancelled' || inv.status === 'paid') {
    const stamp = inv.status === 'cancelled' ? I.cancelledStamp : I.receipt;
    const x = M + d.width('請求書', 26) + 14;
    page.drawRectangle({ x, y: d.headY + 2, width: d.width(stamp, 11) + 16, height: 20, borderColor: NAVY, borderWidth: 1.2, color: WHITE });
    text(stamp, x + 8, d.headY + 7, 11, NAVY);
  }
  let ry = y + 14;
  for (const [k, v] of [
    ['請求書番号', inv.invoice_no],
    ['発行日', inv.issued_on],
    ['お支払い期限', inv.due_on],
  ]) {
    text(`${k}：${v}`, right, ry, 10, INK, 'right');
    ry -= 15;
  }
  y = d.place('parties', y - 76);

  // Billed to (left) and issuer (right)
  const leftW = W / 2 - M;
  const sealTop = y;
  let ly = y;
  for (const l of wrap(`${inv.recipient_name} ${inv.honorific || '様'}`, 15, leftW)) {
    text(l, M, ly, 15);
    ly -= 20;
  }
  page.drawLine({ start: { x: M, y: ly + 14 }, end: { x: M + leftW, y: ly + 14 }, thickness: 0.8, color: INK });
  ly -= 4;
  const addr = [inv.recipient_postal ? `〒${inv.recipient_postal}` : '', inv.recipient_address || ''].filter(Boolean).join(' ');
  for (const l of wrap(addr, 10, leftW)) {
    text(l, M, ly, 10, GREY);
    ly -= 14;
  }
  let iy = y;
  for (const [s, size, color] of [
    [I.issuer, 12, INK],
    [I.issuerAddress, 10, GREY],
    ['TEL 048-924-2401', 10, GREY],
    [I.regNo, 10, GREY],
  ]) {
    text(s, right, iy, size, color, 'right');
    iy -= size + 5;
  }
  y = d.place('total', Math.min(ly, iy) - 22);
  if (inv.status !== 'cancelled') await drawSeal(d, assets, sealTop, { nameOnly: true });

  // ご請求金額（消費税込）
  page.drawRectangle({ x: M, y: y - 14, width: W - 2 * M, height: 40, color: PALE });
  page.drawRectangle({ x: M, y: y - 14, width: 3, height: 40, color: NAVY });
  text('ご請求金額（消費税込）', M + 14, y, 13, NAVY);
  text(Y(inv.total_yen), right - 12, y - 2, 22, NAVY, 'right');
  y = d.place('bank', y - 50);

  // お振込先 right under ご請求金額. Bank chosen on the invoice (owner, 2026-12-03); older invoices: the default one.
  const bank = wrap(inv.bank ? `お振込先：${inv.bank}` : I.bank, 12, W - 2 * M - 24);
  const boxH = bank.length * 17 + 14;
  page.drawRectangle({ x: M, y: y - boxH + 19, width: W - 2 * M, height: boxH, color: PALE });
  page.drawRectangle({ x: M, y: y - boxH + 19, width: 3, height: boxH, color: NAVY });
  for (const l of bank) {
    text(l, M + 14, y, 12, NAVY);
    y -= 17;
  }
  y = d.place('period', y - 26);
  text('P 谷塚駅東口共同駐車場', M, y, 10, GREY);
  y = d.place('table', y - 40);

  const inclusive = inv.tax_mode === 'inclusive';
  const th = inclusive ? ['項目', '単価（税込）', '数量', '金額（税込）'] : ['項目', '単価', '数量', '金額'];
  y = itemTable(d, y, th, inv.lines || [], Y, { unitFirst: true });
  y -= 4;
  const sums = inclusive
    ? [['合計', Y(inv.total_yen)], ['（うち消費税10%）', Y(inv.tax_yen)]]
    : [['小計', Y(inv.subtotal_yen)], ['消費税（10%）', Y(inv.tax_yen)], ['合計', Y(inv.total_yen)]];
  for (const [k, v] of sums) {
    text(k, right - 120, y, 10.5, INK, 'right');
    text(v, right - 4, y, 10.5, INK, 'right');
    y -= 16;
  }
  // Transfer notes at the bottom, after the last row (owner, 2026-12-08)
  y -= 18;
  for (const n of NOTES) {
    for (const l of wrap(n, 10, W - 2 * M)) {
      text(l, M, y, 10, GREY);
      y -= 15;
    }
  }
  text(I.issuer, W / 2, 30, 8, GREY, 'center');
  return d.doc.save();
}
