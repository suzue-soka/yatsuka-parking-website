// AMS お客様さぽーとセンター reports (対応報告書) — owner, 2026-12-02.
//
// Email from no-reply@amano-ams.jp, subject:
//   【至急・重要】対応報告書＿02776669＿202612021000＿事故・盗難＿谷塚駅東口共同駐車場
// Body: 「（報告内容）」 lines "label：value" (full-width colon), then free text. Personal data is not in
// the email: it is in a text file behind a HENNGE link (Shift_JIS), which repeats the report and adds
// 「（利用者情報）」 with "label1:value" lines (half-width colon, numbered per person).
//
// Kinds kept on the site: 料金請求 (a car left without paying) → 'unpaid'; 事故・盗難 → 'accident'.

const FIELDS = {
  '受付No.': 'receptionNo',
  受付日時: 'receivedAt',
  発生日時: 'occurredAt',
  完了日時: 'completedAt',
  設置場所名称: 'location',
  設置機器名称: 'equipment',
  入電方法: 'channel',
  事象項目: 'categories',
  コメント: 'comment',
  事故状況: 'situation',
  車種: 'car',
};

const PERSON = {
  利用者名: 'name',
  電話番号: 'phone',
  住所: 'address',
  領収証宛名: 'receiptName',
  事業者登録番号: 'businessRegNo',
  入庫日時: 'enteredAt',
  出庫日時: 'exitedAt',
  駐車料金: 'parkingFee',
  請求金額: 'claim',
  返金金額: 'refund',
  利用車室: 'space',
  車両番号: 'plate',
  備考: 'note',
};

const clean = (s) => String(s ?? '').replace(/\r/g, '').trim();

/** Subject → { receptionNo, at: 'YYYY-MM-DDTHH:MM', categories[], urgent, important } or null. */
export function parseSubject(subject) {
  const s = clean(subject);
  const m = s.match(/対応報告書[＿_](\d+)[＿_](\d{12})[＿_]([^＿_]+)[＿_]/);
  if (!m) return null;
  const t = m[2];
  return {
    receptionNo: m[1],
    at: `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}T${t.slice(8, 10)}:${t.slice(10, 12)}`,
    categories: splitCategories(m[3]),
    urgent: s.includes('至急'),
    important: s.includes('重要'),
  };
}

export function splitCategories(v) {
  return clean(v)
    .split(/[、,，]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function kindOf(categories) {
  const c = categories || [];
  if (c.includes('料金請求')) return 'unpaid';
  if (c.includes('事故・盗難')) return 'accident';
  return 'other';
}

/** "2026/12/02 10:00" → "2026-12-02T10:00" (JST, as written), or null. */
export function jstStamp(v) {
  const m = clean(v).match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})/);
  if (!m) return null;
  const p = (n) => String(n).padStart(2, '0');
  return `${m[1]}-${p(m[2])}-${p(m[3])}T${p(m[4])}:${m[5]}`;
}

/**
 * The 「（報告内容）」 part (email body or the HENNGE file).
 * Returns the labelled fields; 'comment' keeps every line from コメント up to the next ＿＿ rule,
 * because AMS writes several lines there (times, the car, the plate).
 */
export function parseReport(text) {
  const lines = clean(text).split('\n');
  const out = {};
  let inComment = false;
  const comment = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (/^[＿_＝=]{5,}/.test(line.trim()) || line.startsWith('（利用者情報）')) {
      if (inComment) inComment = false;
      continue;
    }
    const m = line.match(/^([^：]{1,12})：(.*)$/);
    const key = m && FIELDS[m[1].trim()];
    if (key === 'comment') {
      inComment = true;
      comment.push(m[2].trim());
      continue;
    }
    if (key && !inComment) {
      out[key] = m[2].trim();
      continue;
    }
    if (inComment) comment.push(line.trim());
  }
  if (comment.length) out.comment = comment.join('\n').trim();
  if (out.categories) out.categories = splitCategories(out.categories);
  // Plate and amount written in the comment (e.g. 「車番：2727」「料金100円」, 「車番：姫路501　み　7326」).
  const c = out.comment || '';
  const plate = c.match(/車番[：:][ \t　]*([^\s（(●■]+(?:[ \t　]+[^\s（(●■]+){0,3})/);
  if (plate) out.plateFromComment = plate[1].replace(/[\s　]+/g, ' ').trim();
  const fee = c.match(/料金\s*([\d,]+)\s*円/);
  if (fee) out.feeFromComment = Number(fee[1].replace(/,/g, ''));
  return out;
}

/** 「漢字 カナ（カナ） 様」 → { name, kana }. The kana in brackets is the reading AMS adds. */
export function splitName(v) {
  let s = clean(v).replace(/[\s　]*様$/, '').trim();
  let kana = null;
  const m = s.match(/^(.*?)[（(]([^）)]*)[）)]\s*$/);
  if (m) {
    s = m[1].trim();
    kana = m[2].replace(/[\s　]+/g, ' ').trim() || null;
  }
  return { name: s.replace(/[\s　]+/g, ' ').trim() || null, kana };
}

/** 「〒340-0000 埼玉県…」 → { postal: '340-0000', address: '埼玉県…' }. */
export function splitAddress(v) {
  const s = clean(v).replace(/[\s　]+/g, ' ');
  const m = s.match(/^〒?\s*(\d{3})-?(\d{4})\s*(.*)$/);
  if (m) return { postal: `${m[1]}-${m[2]}`, address: m[3].trim() || null };
  return { postal: null, address: s || null };
}

const yenOf = (v) => {
  const s = clean(v).replace(/[,円\s]/g, '');
  return /^\d+$/.test(s) ? Number(s) : null;
};

/** 「（利用者情報）」 → array of people (usually one). Empty fields are null. */
export function parsePersonal(text) {
  const people = new Map();
  // The address can run over several lines: 「住所1:340-0000」 then the street lines (seen 2026-12-03).
  // A line with no label is added to the address above it, until a blank line or the next label.
  let open = null;
  for (const raw of clean(text).split('\n')) {
    const m = raw.match(/^\s*([^\d:：]+?)(\d+)\s*[:：](.*)$/);
    if (!m) {
      const line = raw.trim();
      if (!line || /^[^:：]{1,15}[:：]/.test(line)) open = null;
      else if (open) open.p.address = open.p.address ? `${open.p.address} ${line}` : line;
      continue;
    }
    const key = PERSON[m[1].trim()];
    if (!key) { open = null; continue; }
    const n = Number(m[2]);
    if (!people.has(n)) people.set(n, {});
    const p = people.get(n);
    p[key] = m[3].trim() || null;
    open = key === 'address' ? { p } : null;
  }
  return [...people.keys()]
    .sort((a, b) => a - b)
    .map((n) => {
      const p = people.get(n);
      const { name, kana } = splitName(p.name);
      const { postal, address } = splitAddress(p.address);
      return {
        name,
        kana,
        phone: p.phone ? p.phone.replace(/[^\d-]/g, '') || null : null,
        postal,
        address,
        receiptName: p.receiptName ?? null,
        enteredAt: p.enteredAt ?? null,
        exitedAt: p.exitedAt ?? null,
        parkingFee: yenOf(p.parkingFee),
        claim: yenOf(p.claim),
        refund: yenOf(p.refund),
        plate: p.plate ?? null,
        note: p.note ?? null,
      };
    });
}

/** Enough to address an invoice: a name and a postal address (owner, 2026-12-02). */
export function canInvoice(c) {
  return Boolean(c?.user_name && c?.address);
}

/** The HENNGE Secure Transfer download link in an AMS email body, or null. */
export function henngeUrl(text) {
  const m = String(text ?? '').match(/https:\/\/download\.transfer\.hennge\.com\/[A-Za-z0-9_-]+/);
  return m ? m[0] : null;
}

/**
 * HENNGE verification-code email (notice@transfer.hennge.com, subject
 * 「【ファイルダウンロード】認証コードのお知らせ: 227837」) → { code, requestedAt: 'YYYY-MM-DDTHH:MM' | null } or null.
 * The code is valid for 10 minutes and once (as the email says).
 */
export function parseHenngeCode(subject, body) {
  const m = String(subject ?? '').match(/認証コード[^0-9]*(\d{6})/) || String(body ?? '').match(/【認証コード】\s*(\d{6})/);
  if (!m) return null;
  const t = String(body ?? '').match(/(\d{4}\/\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2})\s*\(Asia\/Tokyo\)/);
  return { code: m[1], requestedAt: t ? jstStamp(t[1]) : null };
}

/** Columns of ams_cases from one parsed person (parsePersonal) for a case of this kind. */
export function personalColumns(p, kind) {
  const row = {
    personal_fetched_at: new Date().toISOString(),
    user_name: p.name,
    user_kana: p.kana,
    phone: p.phone,
    postal_code: p.postal,
    address: p.address,
    receipt_name: p.receiptName,
    entered_at: p.enteredAt,
    exited_at: p.exitedAt,
    parking_fee_yen: p.parkingFee,
  };
  if (p.claim != null && (kind === 'unpaid' || p.claim > 0)) row.claim_yen = p.claim;
  if (p.plate) row.plate = p.plate;
  return row;
}
