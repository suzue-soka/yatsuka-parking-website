// A 鈴江 monthly customer found in Park Direct's data has moved (owner, 2026-12-20): the 鈴江 row is
// deleted and Park Direct's row is the record, since Park Direct's list is what goes to Amano's Control
// monitor. A 鈴江 car matches a Park Direct car with the same plate, or the same name (the company name
// for a company), even when everything else differs: a customer may have changed cars without telling
// 鈴江, or used the move to change it. One Park Direct contract replaces one 鈴江 car; the Park Direct
// row keeps which one in moved_from, so it is never used for a second car.
// Runs after every Park Direct switchover email and every customer list download.
import { addressKey, samePlate } from './parkdirect-switch.js';

const toHalf = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');
const clean = (s) => toHalf(s).replace(/[（(][^）)]*[）)]/g, ' ').replace(/\s+/g, ' ').trim();
const digits = (s) => String(s ?? '').replace(/[^0-9]/g, '');
const COMPANY = /株式会社|有限会社|合同会社|合資会社|合名会社|一般社団法人|一般財団法人|医療法人|社会福祉法人/;

/** The name without spaces or brackets, and the company part when it has one (「新日本資源株式会社 木賀 陽一」). */
export function nameKeys(name) {
  const c = clean(name);
  return { full: c.replace(/\s/g, '') || null, company: c.split(' ').find((p) => COMPANY.test(p)) || null };
}

/** Same person or the same company. */
export function sameName(a, b) {
  const x = nameKeys(a);
  const y = nameKeys(b);
  if (x.full && x.full === y.full) return true;
  return Boolean(x.company && x.company === y.company);
}

const plateOf = (c) =>
  c.plate_office && c.plate_class && c.plate_kana && c.plate_number
    ? { office: clean(c.plate_office), cls: clean(c.plate_class).toUpperCase(), kana: clean(c.plate_kana), number: c.plate_number }
    : null;
const sameContact = (s, p) =>
  (digits(s.phone) && digits(s.phone) === digits(p.phone)) || Boolean(addressKey(s.address) && addressKey(s.address) === addressKey(p.address));

/**
 * pdCars: active Park Direct cars not yet used (no moved_from). suzueCars: active 鈴江 cars.
 * Each Park Direct car takes at most one 鈴江 car: the same plate first, then the same name with the same
 * phone or address, then the same name alone. Returns [{ pd, suzue, by: 'plate' | 'client' | 'name' }].
 */
export function planMoves(pdCars, suzueCars) {
  const pool = [...(suzueCars || [])];
  const moves = [];
  for (const pd of pdCars || []) {
    const plate = plateOf(pd);
    const tries = [
      ['plate', (s) => plate && samePlate(s, plate)],
      ['client', (s) => sameName(s.customer_name, pd.customer_name) && sameContact(s, pd)],
      ['name', (s) => sameName(s.customer_name, pd.customer_name)],
    ];
    for (const [by, test] of tries) {
      const i = pool.findIndex(test);
      if (i < 0) continue;
      moves.push({ pd, suzue: pool[i], by });
      pool.splice(i, 1);
      break;
    }
  }
  return moves;
}

const plateText = (c) => [c.plate_office, c.plate_class, c.plate_kana, c.plate_number].filter(Boolean).join(' ');
const COLS = 'id, customer_name, phone, address, plate_office, plate_class, plate_kana, plate_number, space_no, start_date';

/**
 * Deletes every active 鈴江 car that a Park Direct car replaces. db: Supabase client with the secret key.
 * Returns { error } or { moved: [{ suzue, name, pd, by }] }.
 */
export async function applyMoves(db) {
  const { data: pd, error: e1 } = await db.from('monthly_cars').select(COLS).eq('source', 'parkdirect').eq('status', 'active').is('moved_from', null).order('id');
  if (e1) return { error: e1.message };
  const { data: suzue, error: e2 } = await db.from('monthly_cars').select(COLS).eq('source', 'suzue').eq('status', 'active').order('id');
  if (e2) return { error: e2.message };
  const moved = [];
  for (const m of planMoves(pd, suzue)) {
    const from = [m.suzue.customer_name, plateText(m.suzue)].filter(Boolean).join(' / ');
    const { error: u } = await db.from('monthly_cars').update({ moved_from: from, updated_at: new Date().toISOString() }).eq('id', m.pd.id);
    if (u) return { error: u.message, moved };
    const { error: d } = await db.from('monthly_cars').delete().eq('id', m.suzue.id);
    if (d) return { error: d.message, moved };
    await db.from('audit_log').insert({
      actor: null,
      action: 'auto_delete_moved_suzue_car',
      entity: 'monthly_car',
      entity_id: String(m.suzue.id),
      detail: { by: m.by, parkDirectCar: m.pd.id, deleted: m.suzue },
    });
    moved.push({ suzue: m.suzue.id, name: m.suzue.customer_name, pd: m.pd.id, by: m.by });
  }
  return { moved };
}
