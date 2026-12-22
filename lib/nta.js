// Check of a partner applicant against the National Tax Agency's public data (owner, 2026-12-07):
// 法人番号 Web-API for corporations, 適格請求書発行事業者 Web-API (invoice registration number) for
// sole proprietors. One アプリケーションID serves both (NTA terms of 2026-09-24); it is the env var NTA_APP_ID.
// Sources: https://www.houjin-bangou.nta.go.jp/documents/k-web-api-kinou-gaiyo.pdf (Ver.4),
// https://www.invoice-kohyo.nta.go.jp/files/k-web-api-kinou.pdf (Ver.1), checkdigit.pdf of the NTA.

const HOUJIN_API = 'https://api.houjin-bangou.nta.go.jp/4';
const INVOICE_API = 'https://web-api.invoice-kohyo.nta.go.jp/1';
const TIMEOUT_MS = 6000;

// Wording the NTA terms (Art. 6) require where a service shows data obtained through the Web-API.
export const NTA_CREDIT = 'このサービスは、国税庁法人番号システム Web-API 機能を利用して取得した情報をもとに作成しているが、サービスの内容は国税庁によって保証されたものではない';

// 13-digit 法人番号 = check digit + 12-digit 会社法人等番号 (the number printed on the 登記事項証明書).
// Check digit = 9 − (sum of the 12 digits, weight 1 on odd and 2 on even positions from the lowest, mod 9).
export function checkDigit(base12) {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(base12[11 - i]) * (i % 2 === 0 ? 1 : 2);
  return 9 - (sum % 9);
}

const toAscii = (s) => String(s ?? '').normalize('NFKC').replace(/[\s\-‐－ー―]/g, '').toUpperCase();

// The number a shop typed, as the API takes it. Corporations: 13 digits, the 12-digit 会社法人等番号, or their
// invoice number (T + the 法人番号). Sole proprietors: the invoice number, T + 13 digits.
// Returns { kind: 'houjin' | 'invoice', number } , null when nothing was typed, or { error: true }.
export function parseRegNumber(raw, corporation) {
  const s = toAscii(raw);
  if (!s) return null;
  if (corporation) {
    const digits = s.startsWith('T') ? s.slice(1) : s;
    if (/^\d{12}$/.test(digits)) return { kind: 'houjin', number: `${checkDigit(digits)}${digits}` };
    if (/^\d{13}$/.test(digits) && checkDigit(digits.slice(1)) === Number(digits[0])) return { kind: 'houjin', number: digits };
    return { error: true };
  }
  const digits = s.startsWith('T') ? s.slice(1) : s;
  if (/^\d{13}$/.test(digits) && checkDigit(digits.slice(1)) === Number(digits[0])) return { kind: 'invoice', number: `T${digits}` };
  return { error: true };
}

const PREFS = ['北海道', '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県', '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県', '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県', '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県', '鳥取県', '島根県', '岡山県', '広島県', '山口県', '徳島県', '香川県', '愛媛県', '高知県', '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県', '沖縄県'];

/** JIS prefecture code ('01'–'47') of an address that starts with a prefecture, else null. */
export function prefectureCode(address) {
  const a = String(address ?? '').normalize('NFKC').trim();
  const i = PREFS.findIndex((p) => a.startsWith(p));
  return i < 0 ? null : String(i + 1).padStart(2, '0');
}

// Names and addresses compared as text: width, spaces, legal-form words and block numbers made uniform.
const KANJI_NUM = { 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
function kanjiNumber(k) {
  // 一〜九十九 (enough for 丁目)
  let n = 0;
  let cur = 0;
  for (const ch of k) {
    if (ch === '十') {
      n += (cur || 1) * 10;
      cur = 0;
    } else cur = KANJI_NUM[ch];
  }
  return String(n + cur);
}
export function normName(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .replace(/\s/g, '')
    .replace(/株式会社|有限会社|合同会社|合資会社|合名会社|一般社団法人|一般財団法人|医療法人社団|医療法人財団|医療法人|社会福祉法人|特定非営利活動法人|\(株\)|\(有\)|\(同\)|\(医\)|㈱|㈲/g, '')
    .toLowerCase();
}
export function normAddress(s) {
  let a = String(s ?? '').normalize('NFKC').replace(/\s/g, '');
  const pref = PREFS.find((p) => a.startsWith(p));
  if (pref) a = a.slice(pref.length);
  return a
    .replace(/[一二三四五六七八九十〇]+(?=丁目)/g, kanjiNumber)
    .replace(/丁目|番地の?|番(?!町)|の(?=\d)/g, '-')
    .replace(/号$/, '')
    .replace(/号/g, '-')
    .replace(/[‐－ー―−]/g, '-')
    .replace(/-+/g, '-')
    .replace(/-$/, '');
}

/** 'match' when the official text is in the applicant's (or the reverse), else 'mismatch'; null if either is empty. */
export function compare(official, typed, norm) {
  const o = norm(official);
  const t = norm(typed);
  if (!o || !t) return null;
  return t.includes(o) || o.includes(t) ? 'match' : 'mismatch';
}

// --- tiny XML reader for the 法人番号 API answer (flat elements only) ---
function xmlField(block, tag) {
  const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m ? m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim() : '';
}
export function parseHoujinXml(xml) {
  return [...String(xml).matchAll(/<corporation>([\s\S]*?)<\/corporation>/g)].map(([, b]) => ({
    number: xmlField(b, 'corporateNumber'),
    name: xmlField(b, 'name'),
    address: `${xmlField(b, 'prefectureName')}${xmlField(b, 'cityName')}${xmlField(b, 'streetNumber')}`,
    closeDate: xmlField(b, 'closeDate') || null,
    closeCause: xmlField(b, 'closeCause') || null,
    successor: xmlField(b, 'successorCorporateNumber') || null,
    latest: xmlField(b, 'latest') !== '0',
  }));
}

export function parseInvoiceJson(json) {
  return (json?.announcement || []).map((r) => ({
    number: r.registratedNumber,
    kind: r.kind === '1' ? 'individual' : 'corporation',
    name: r.name || '',
    tradeName: r.tradeName || '',
    // Corporations: 所在地. Individuals: only an address they asked to publish (addressRequest), if any.
    address: r.address || r.addressRequest || '',
    registrationDate: r.registrationDate || null,
    // Registration ended: 取消 (disposal) or 失効 (expiry)
    endDate: r.disposalDate || r.expireDate || null,
    latest: r.latest !== '0',
  }));
}

async function get(url, fetchImpl) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetchImpl(url, { signal: ctrl.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Looks the applicant up and returns the record stored in partner_registry.registry_check (admin only).
 * applicant: { name, address, corporation (bool), reg: result of parseRegNumber or null }.
 * status: 'found' | 'not_found' | 'candidates' | 'no_number' (sole proprietor without number) | 'no_id' | 'error'.
 */
export async function checkApplicant(applicant, { appId = process.env.NTA_APP_ID, fetchImpl = fetch } = {}) {
  const at = new Date().toISOString();
  const { name, address, corporation, reg } = applicant;
  const base = { at, number: reg?.number || null };
  if (!corporation && !reg) return { ...base, status: 'no_number' };
  if (!appId) return { ...base, status: 'no_id' };
  const id = encodeURIComponent(appId);
  try {
    if (reg?.kind === 'invoice') {
      const res = await get(`${INVOICE_API}/num?id=${id}&number=${reg.number}&type=21&history=0`, fetchImpl);
      const rec = parseInvoiceJson(await res.json()).find((r) => r.latest);
      if (!rec) return { ...base, source: 'invoice', status: 'not_found' };
      return {
        ...base,
        source: 'invoice',
        status: 'found',
        official: rec,
        nameMatch: compare(rec.name, name, normName) === 'match' || compare(rec.tradeName, name, normName) === 'match' ? 'match' : compare(rec.name, name, normName),
        addressMatch: compare(rec.address, address, normAddress),
      };
    }
    if (reg?.kind === 'houjin') {
      const res = await get(`${HOUJIN_API}/num?id=${id}&number=${reg.number}&type=12&history=0`, fetchImpl);
      const rec = parseHoujinXml(await res.text()).find((r) => r.latest);
      if (!rec) return { ...base, source: 'houjin', status: 'not_found' };
      return { ...base, source: 'houjin', status: 'found', official: rec, nameMatch: compare(rec.name, name, normName), addressMatch: compare(rec.address, address, normAddress) };
    }
    // Corporation without a number: name search (partial match), in the prefecture of the address
    const q = normName(name);
    if (!q) return { ...base, status: 'not_found' };
    const pref = prefectureCode(address);
    const url = `${HOUJIN_API}/name?id=${id}&name=${encodeURIComponent(q)}&type=12&mode=2&target=1&close=1${pref ? `&address=${pref}` : ''}`;
    const res = await get(url, fetchImpl);
    const list = parseHoujinXml(await res.text()).filter((r) => r.latest);
    if (!list.length) return { ...base, source: 'name', status: 'not_found' };
    const candidates = list
      .map((r) => ({ ...r, nameMatch: compare(r.name, name, normName), addressMatch: compare(r.address, address, normAddress) }))
      .sort((a, b) => (b.addressMatch === 'match') - (a.addressMatch === 'match'))
      .slice(0, 5);
    return { ...base, source: 'name', status: 'candidates', total: list.length, candidates };
  } catch (e) {
    return { ...base, status: 'error', error: e.name === 'AbortError' ? 'timeout' : String(e.message || e).slice(0, 200) };
  }
}

/**
 * Saves a check in the admin-only table partner_registry (Jose 2026-12-22): the check itself every time, and the
 * registered address with its time only when the applicant was found, so a failed check never erases the address
 * kept before. `admin` = service role. Never throws: a check that cannot be saved does not fail the caller.
 */
export async function saveRegistryCheck(admin, partnerId, check) {
  const address = check?.status === 'found' ? String(check.official?.address || '').trim() : '';
  const row = { partner_id: partnerId, registry_check: check, ...(address ? { address, checked_at: check.at } : {}) };
  const { error } = await admin.from('partner_registry').upsert(row, { onConflict: 'partner_id' });
  if (error) console.error('registry check not saved', error.message);
  return !error;
}
