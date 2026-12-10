// Park Direct 「新着の既契約の切替がありました」 emails (owner, 2026-12-10): a 鈴江 monthly customer has
// switched to a Park Direct contract. These contracts are not in the 顧客リスト出力 export (its 契約 box
// lists new contracts only), so the office PC opens the contract page linked in the email
// (https://mgt.park-direct.jp/manage/detail_contract?contract_id=N, title 顧客情報) and sends its visible
// text here. The page shows the 申込番号 (same key as the export, so the car is 'PD <申込番号>'), 区画,
// contractor, vehicle and plate.

const toHalf = (s) =>
  String(s ?? '')
    .replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/　/g, ' ');
const clean = (s) => toHalf(s).replace(/\s+/g, ' ').trim();

/** Value written after `label` on the same line ("申込番号：123" / "申込番号 123") or on the next non-empty line. */
export function valueAfter(lines, label) {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.startsWith(label)) continue;
    const rest = line.slice(label.length).replace(/^[\s:：]+/, '').trim();
    if (rest) return rest;
    for (let j = i + 1; j < lines.length && j <= i + 3; j++) if (lines[j].trim()) return lines[j].trim();
  }
  return null;
}

// 「大宮 581 て 6670」「足立 331 ら 1507」「草加 500 あ ・・12」.
const PLATE = /([一-龯々ぁ-んァ-ヶー]{1,5})\s*([0-9A-Z]{1,3})\s*([ぁ-ん])\s*([0-9・.\-]{1,5}[0-9])/;

/**
 * Parses the page text. Layout seen on 2026-12-10 (contract 1850181): each label on its own line and
 * its value on the next one (申込番号 / 6325-6019-9391, 契約期間 / 2027/02/01 - 2028/01/31, 指定区画 / 16,
 * お名前 / name under 契約者情報); under 車情報: 契約車両, 所有車, then the vehicle line (maker model colour)
 * and the plate line (春日部 580 ほ 3722).
 * Returns { app, space, name, postal, address, phones: ['0489…'], vehicle, plate: { office, cls, kana, number } | null, start, end }.
 */
export function parseContractPage(text) {
  const lines = toHalf(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const app = (valueAfter(lines, '申込番号') || '').match(/\d{4}-\d{4}-\d{4}/)?.[0] || null;
  const space = valueAfter(lines, '指定区画');
  const holder = lines.indexOf('契約者情報');
  const own = holder >= 0 ? lines.slice(holder) : [];
  const name = holder >= 0 ? valueAfter(own, 'お名前') : null;
  // 住所 / 〒3400022 / address; 電話番号 / 自宅<tab>048… / 携帯<tab>090… (contract holder's own section).
  const block = (label, end) => {
    const i = own.indexOf(label);
    if (i < 0) return [];
    const out = [];
    for (let j = i + 1; j < own.length && j <= i + 4 && !end.includes(own[j]); j++) out.push(own[j]);
    return out;
  };
  const addrLines = block('住所', ['電話番号', 'メールアドレス']);
  const postal = addrLines.join(' ').match(/〒?\s*(\d{3})-?(\d{4})/);
  const address = clean(addrLines.find((l) => !/^〒?\s*\d{3}-?\d{4}$/.test(l)) || '') || null;
  const phones = [...block('電話番号', ['メールアドレス', '職業']).join(' ').matchAll(/0\d{1,4}-?\d{1,4}-?\d{3,4}/g)]
    .map((m) => m[0].replace(/-/g, ''))
    .filter((d) => d.length >= 10 && d.length <= 11);

  // The plate is read only under 車情報, so an address or a number elsewhere is never taken for it.
  const carAt = lines.indexOf('車情報');
  let plate = null;
  let vehicle = null;
  if (carAt >= 0) {
    for (let i = carAt + 1; i < lines.length && i <= carAt + 8; i++) {
      const m = PLATE.exec(lines[i]);
      if (!m) continue;
      const digits = m[4].replace(/[^0-9]/g, '');
      if (!digits || digits.length > 4) continue;
      plate = { office: m[1], cls: m[2].toUpperCase(), kana: m[3], number: digits };
      const before = lines[i - 1];
      if (before && !['車情報', '契約車両', '所有車'].includes(before)) vehicle = clean(before);
      break;
    }
  }
  const period = valueAfter(lines, '契約期間') || '';
  const dates = [...period.matchAll(/(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})/g)].map(
    (d) => `${d[1]}-${d[2].padStart(2, '0')}-${d[3].padStart(2, '0')}`,
  );
  return {
    app,
    space: space ? clean(space).split(' ')[0] : null,
    name: name ? clean(name) : null,
    postal: postal ? `${postal[1]}-${postal[2]}` : null,
    address,
    phones,
    vehicle,
    plate,
    start: dates[0] || null,
    end: dates[1] || null,
  };
}

const KANJI = { 〇: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
/** 一 → 1, 十二 → 12, 二十三 → 23 (丁目 numbers). */
function kanjiNumber(k) {
  if (!k.includes('十')) return Number([...k].map((c) => KANJI[c]).join(''));
  const [t, o] = k.split('十');
  return (t ? KANJI[t] : 1) * 10 + (o ? KANJI[o] : 0);
}

/**
 * Address down to its last block number, for comparing the Suzue list (埼玉県草加市瀬崎1－8－1) with
 * Park Direct (埼玉県草加市瀬崎一丁目8-1 <building> 403号): prefecture, spaces and building dropped,
 * 丁目/番地/番/号 and every dash written as "-".
 */
export function addressKey(s) {
  const a = toHalf(s)
    .replace(/〒?\s*\d{3}-?\d{4}/, '')
    .replace(/[〇一二三四五六七八九十]+(?=丁目)/g, (k) => String(kanjiNumber(k)))
    .replace(/丁目|番地|番/g, '-')
    .replace(/[‐‑‒–—―−ー－]/g, '-')
    .replace(/\s+/g, '')
    .replace(/^(東京都|北海道|(?:京都|大阪)府|.{2,3}県)/, '');
  return /^(.*?\d+(?:-\d+)*)/.exec(a)?.[1] || null;
}

const digits = (s) => String(s ?? '').replace(/[^0-9]/g, '');
const nameKey = (s) => clean(s).replace(/\s/g, '');

/**
 * Same client although the plate differs (owner, 2026-12-10: a customer may have changed cars without
 * telling 鈴江): same name, and the same phone number or the same address.
 */
export function sameClient(car, p) {
  if (!p.name || nameKey(car.customer_name) !== nameKey(p.name)) return false;
  const phone = digits(car.phone);
  if (phone && p.phones.includes(phone)) return true;
  const a = addressKey(car.address);
  return Boolean(a && a === addressKey(p.address));
}

/** Same plate: office, class, kana and number (leading zeros ignored). */
export function samePlate(car, plate) {
  if (!plate) return false;
  const n = (s) => String(s ?? '').replace(/^0+/, '');
  return (
    clean(car.plate_office) === plate.office &&
    clean(car.plate_class).toUpperCase() === plate.cls &&
    clean(car.plate_kana) === plate.kana &&
    n(car.plate_number) === n(plate.number)
  );
}

/**
 * Applies one switchover: adds (or updates) the Park Direct car 'PD <申込番号>' and marks the active 鈴江
 * car with the same plate 'moved'; when no plate matches, the one active 鈴江 car of the same client
 * (sameClient) instead, with the new plate noted on it. db: Supabase client with the secret key.
 * Returns { error } ('read' when the page has no 申込番号 or plate; 'save' with message) or { result }.
 */
export async function applySwitch(db, { text, contractUrl }) {
  const p = parseContractPage(text);
  if (!p.app || !p.plate) return { error: 'read', parsed: p };

  const ref = `PD ${p.app}`;
  const car = {
    source: 'parkdirect',
    external_ref: ref,
    status: 'active',
    customer_name: p.name || `(${ref})`,
    space_no: p.space,
    vehicle: p.vehicle,
    plate_office: p.plate.office,
    plate_class: p.plate.cls,
    plate_kana: p.plate.kana,
    plate_number: p.plate.number,
    start_date: p.start,
    end_date: p.end,
    postal_code: p.postal,
    address: p.address,
    phone: p.phones[0] || null,
    note: `切替 ${contractUrl || ''}`.trim(),
  };
  const now = new Date().toISOString();
  const { data: old, error: e1 } = await db.from('monthly_cars').select('id').eq('source', 'parkdirect').eq('external_ref', ref).maybeSingle();
  if (e1) return { error: 'save', message: e1.message };
  let pdCar;
  if (old) {
    const { error } = await db.from('monthly_cars').update({ ...car, updated_at: now }).eq('id', old.id);
    if (error) return { error: 'save', message: error.message };
    pdCar = old.id;
  } else {
    const { data, error } = await db.from('monthly_cars').insert(car).select('id').single();
    if (error) return { error: 'save', message: error.message };
    pdCar = data.id;
  }

  const { data: suzue, error: e2 } = await db
    .from('monthly_cars')
    .select('id, customer_name, phone, address, note, plate_office, plate_class, plate_kana, plate_number')
    .eq('source', 'suzue')
    .eq('status', 'active');
  if (e2) return { error: 'save', message: e2.message };
  const plate = `${p.plate.office} ${p.plate.cls} ${p.plate.kana} ${p.plate.number}`;
  let matches = (suzue || []).filter((c) => samePlate(c, p.plate));
  let by = 'plate';
  if (!matches.length) {
    matches = (suzue || []).filter((c) => sameClient(c, p));
    by = 'client';
  }
  let moved = null;
  let oldPlate = null;
  if (matches.length === 1) {
    const m = matches[0];
    const patch = { status: 'moved', status_changed_at: now, updated_at: now };
    if (by === 'client') {
      // Shown on /admin/monthly under the Suzue row's plate.
      oldPlate = [m.plate_office, m.plate_class, m.plate_kana, m.plate_number].filter(Boolean).join(' ');
      patch.note = [m.note, `plate-changed:${plate}`].filter(Boolean).join('\n');
    }
    const { error } = await db.from('monthly_cars').update(patch).eq('id', m.id);
    if (error) return { error: 'save', message: error.message };
    moved = m.id;
  }
  const result = { app: p.app, space: p.space, plate, parkDirectCar: pdCar, added: !old, suzueMoved: moved, suzueMatches: matches.length, matchedBy: moved ? by : null, oldPlate };
  await db.from('audit_log').insert({ actor: null, action: 'auto_parkdirect_switch', entity: 'monthly_cars', entity_id: ref, detail: result });
  return { result };
}
