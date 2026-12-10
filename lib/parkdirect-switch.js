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
 * Returns { app, space, name, vehicle, plate: { office, cls, kana, number } | null, start, end }.
 */
export function parseContractPage(text) {
  const lines = toHalf(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const app = (valueAfter(lines, '申込番号') || '').match(/\d{4}-\d{4}-\d{4}/)?.[0] || null;
  const space = valueAfter(lines, '指定区画');
  const holder = lines.indexOf('契約者情報');
  const name = holder >= 0 ? valueAfter(lines.slice(holder), 'お名前') : null;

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
    vehicle,
    plate,
    start: dates[0] || null,
    end: dates[1] || null,
  };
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
 * car with the same plate 'moved'. db: Supabase client with the secret key.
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
    .select('id, plate_office, plate_class, plate_kana, plate_number')
    .eq('source', 'suzue')
    .eq('status', 'active');
  if (e2) return { error: 'save', message: e2.message };
  const matches = (suzue || []).filter((c) => samePlate(c, p.plate));
  let moved = null;
  if (matches.length === 1) {
    const { error } = await db
      .from('monthly_cars')
      .update({ status: 'moved', status_changed_at: now, updated_at: now })
      .eq('id', matches[0].id);
    if (error) return { error: 'save', message: error.message };
    moved = matches[0].id;
  }
  const plate = `${p.plate.office} ${p.plate.cls} ${p.plate.kana} ${p.plate.number}`;
  const result = { app: p.app, space: p.space, plate, parkDirectCar: pdCar, added: !old, suzueMoved: moved, suzueMatches: matches.length };
  await db.from('audit_log').insert({ actor: null, action: 'auto_parkdirect_switch', entity: 'monthly_cars', entity_id: ref, detail: result });
  return { result };
}
