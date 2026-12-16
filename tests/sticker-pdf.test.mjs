import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';
import { stickerPdf } from '../lib/sticker-pdf.js';

test('sticker PDF: card page and map page, A4', async () => {
  const font = await readFile(new URL('../assets/fonts/ipag.ttf', import.meta.url));
  const bytes = await stickerPdf({
    partner: { partner_code: 'P001', name: '谷塚クリニック', address: '' },
    sheet: { name: '谷塚クリニック', line: '医療・クリニック', phone: '048-000-0001', hours: '月〜金 09:00〜12:30\n15:00〜20:00', closed: '日・祝', benefit: '税込1,000円以上お買い上げで1時間割引／駐車料金無料' },
    logo: null,
    websiteUrl: 'https://example.com/',
    shop: null,
    tiles: async () => null,
    assets: { font, fontkit },
    today: '2026-12-16',
  });
  const doc = await PDFDocument.load(bytes);
  assert.equal(doc.getPageCount(), 2);
  const { width, height } = doc.getPage(0).getSize();
  assert.ok(Math.abs(width - 595.28) < 1 && Math.abs(height - 841.89) < 1);
});
