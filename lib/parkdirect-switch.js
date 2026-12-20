// Park Direct 「新着の既契約の切替がありました」 emails (owner, 2026-12-10): a 鈴江 monthly customer has
// switched to a Park Direct contract. These contracts are not in the 顧客リスト出力 export (its 契約 box
// lists new contracts only), so the office PC opens the contract page linked in the email
// (https://mgt.park-direct.jp/manage/detail_contract?contract_id=N, title 顧客情報) and sends its visible
// text here. The page shows the 申込番号 (same key as the export, so the car is 'PD <申込番号>'), 区画,
// contractor, vehicle and plate.

import { applyMoves } from './monthly-moves.js';
import { fillMissingKana } from './kana-auto.js';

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
 * Returns { app, space, name, kana, postal, address, phones: ['0489…'], vehicle, plate: { office, cls, kana, number } | null,
 * plateText (what the page shows instead of a whole plate, or null), start, end }.
 */
export function parseContractPage(text) {
  const lines = toHalf(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const app = (valueAfter(lines, '申込番号') || '').match(/\d{4}-\d{4}-\d{4}/)?.[0] || null;
  const space = valueAfter(lines, '指定区画');
  const holder = lines.indexOf('契約者情報');
  const own = holder >= 0 ? lines.slice(holder) : [];
  // The page heading also names the customer: 申込・契約管理へ戻る / 法人 or 個人 / name (company + contact).
  const back = lines.indexOf('申込・契約管理へ戻る');
  const heading = back >= 0 && ['法人', '個人'].includes(lines[back + 1]) ? lines[back + 2] : null;
  const name = (holder >= 0 ? valueAfter(own, 'お名前') : null) || heading;
  // A company page has 法人名 / 法人名(フリガナ) / 担当者名 instead of お名前.
  const kana = holder >= 0 ? valueAfter(own, 'お名前(フリガナ)') || valueAfter(own, '法人名(フリガナ)') : null;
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
  // Lines there (seen 2026-12-18): 契約車両, 所有車 or 不特定多数, the vehicle (maker model colour), the
  // plate; company contracts may show only 不特定多数 (any vehicle), or nothing, or an incomplete plate
  // (「春日部 も 58」). Without a whole plate, the text found is kept as plateText.
  const carAt = lines.indexOf('車情報');
  let plate = null;
  let vehicle = null;
  let plateText = null;
  if (carAt >= 0) {
    const car = [];
    for (let i = carAt + 1; i < lines.length && i <= carAt + 8 && !lines[i].startsWith('トラック'); i++) {
      if (!['契約車両', '所有車'].includes(lines[i])) car.push(lines[i]);
    }
    const at = car.findIndex((l) => {
      const m = PLATE.exec(l);
      return m && m[4].replace(/[^0-9]/g, '').length <= 4;
    });
    if (at >= 0) {
      const m = PLATE.exec(car[at]);
      plate = { office: m[1], cls: m[2].toUpperCase(), kana: m[3], number: m[4].replace(/[^0-9]/g, '') };
      if (at > 0) vehicle = clean(car[at - 1]);
    } else if (car.length) {
      plateText = clean(car[car.length - 1]);
      if (car.length > 1) vehicle = clean(car[car.length - 2]);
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
    kana: kana && /^[ァ-ヺー・\s]+$/.test(clean(kana)) ? clean(kana) : null,
    postal: postal ? `${postal[1]}-${postal[2]}` : null,
    address,
    phones,
    vehicle,
    plate,
    plateText,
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
 * Applies one switchover: adds (or updates) the Park Direct car 'PD <申込番号>', also without a whole
 * plate (it is then flagged on /admin/monthly), then deletes the 鈴江 car it replaces (applyMoves) and
 * gives a missing フリガナ an automatic reading. db: Supabase client with the secret key.
 * Returns { error } ('read' when the page has no 申込番号; 'save' with message) or { result }.
 */
export async function applySwitch(db, { text, contractUrl }) {
  const p = parseContractPage(text);
  if (!p.app) return { error: 'read', parsed: p };

  const ref = `PD ${p.app}`;
  const car = {
    source: 'parkdirect',
    external_ref: ref,
    status: 'active',
    customer_name: p.name || `(${ref})`,
    space_no: p.space,
    vehicle: p.vehicle,
    plate_office: p.plate?.office || null,
    plate_class: p.plate?.cls || null,
    plate_kana: p.plate?.kana || null,
    plate_number: p.plate?.number || null,
    start_date: p.start,
    end_date: p.end,
    postal_code: p.postal,
    address: p.address,
    phone: p.phones[0] || null,
    note: [`切替 ${contractUrl || ''}`.trim(), p.plateText ? `plate-text:${p.plateText}` : null].filter(Boolean).join('\n'),
  };
  // Park Direct's reading wins; without one, an automatic or edited reading already stored is kept.
  if (p.kana) Object.assign(car, { customer_kana: p.kana, kana_auto: false });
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

  const moves = await applyMoves(db);
  if (moves.error) return { error: 'save', message: moves.error };
  const kana = await fillMissingKana(db);
  const plate = p.plate ? `${p.plate.office} ${p.plate.cls} ${p.plate.kana} ${p.plate.number}` : null;
  const result = { app: p.app, space: p.space, plate, plateText: p.plateText, parkDirectCar: pdCar, added: !old, suzueDeleted: moves.moved, kanaFilled: kana.filled ?? 0 };
  await db.from('audit_log').insert({ actor: null, action: 'auto_parkdirect_switch', entity: 'monthly_cars', entity_id: ref, detail: result });
  return { result };
}
