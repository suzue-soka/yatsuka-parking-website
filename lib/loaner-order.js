// Suzue's own loaner order to Amano (owner, 2026-12-22 and 2026-12-26): which Btn. IDs the order gets, the
// discount values the shops use, and which shops an order can match. Pure functions, used by the page, the
// order form in the browser and the server actions.

// Loaner Btn. IDs from the top, two per machine (owner, 2026-12-06): 98・99, 96・97, 94・95, 92・93.
export const LOANER_PAIRS = [98, 96, 94, 92];

// The pairs order_loaner_machines will give, in order: a pair is free when no shop has one of its IDs today
// (valid_to empty or after today) and no loaner in the register has one of them. Same rule as the SQL function.
export function freePairs(storeRows, loanerRows, today) {
  const shopTaken = new Set((storeRows || []).filter((s) => !s.valid_to || s.valid_to > today).map((s) => s.store_no));
  const loanerTaken = new Set((loanerRows || []).flatMap((m) => [m.store_no, m.store_no2]).filter(Boolean));
  return LOANER_PAIRS.filter((a) => ![a, a + 1].some((n) => shopTaken.has(n) || loanerTaken.has(n)));
}

// One button value as text: '400', 'full' (全額無料) or null (not used).
export const valueKey = (v) => (v === 'full' ? 'full' : Number(v) > 0 ? String(Number(v)) : null);

// The shops counted (owner, 2026-12-26 "ok"): approved shops with the values their buttons have today, and
// shops whose application is still pending with the values they asked for. Shops that have left do not count.
// Returns [{ name, pending, values: ['400', '800'] }].
export function shopsInUse({ partners, storeRows, requests, today }) {
  const byId = new Map((partners || []).map((p) => [p.id, p]));
  const shops = new Map();
  const add = (p, pending, v) => {
    const k = valueKey(v);
    if (!k) return;
    if (!shops.has(p.id)) shops.set(p.id, { name: p.name, pending, values: new Set() });
    shops.get(p.id).values.add(k);
  };
  for (const s of storeRows || []) {
    const p = byId.get(s.partner_id);
    if (!p || !['approved', 'active', 'suspended'].includes(p.status) || p.terminated_at) continue;
    if (s.valid_to && s.valid_to <= today) continue;
    add(p, false, s.value);
  }
  for (const r of requests || []) {
    const p = byId.get(r.partner_id);
    if (!p || p.status !== 'applied' || r.kind !== 'application' || r.status !== 'pending') continue;
    for (const item of r.items || []) for (const v of item.values || []) add(p, true, v);
  }
  return [...shops.values()].map((s) => ({ ...s, values: [...s.values] }));
}

// Each value with the shops that use it, smallest first, 'full' last.
export function valuesInUse(shops) {
  const map = new Map();
  for (const s of shops) for (const v of s.values) map.set(v, [...(map.get(v) || []), s]);
  return [...map.entries()]
    .sort(([a], [b]) => (a === 'full' ? 1 : b === 'full' ? -1 : Number(a) - Number(b)))
    .map(([value, list]) => ({ value, shops: list }));
}

// Shops whose values no set of up to two machines of this order holds (the owner lends up to two loaners to
// one shop, 2026-12-26). machines: [{ b1, b2 }] with values as valueKey gives them.
export function shopsNotMatched(shops, machines) {
  const sets = machines.map((m) => new Set([m.b1, m.b2].filter(Boolean)));
  const covers = (vals, set) => vals.every((v) => set.has(v));
  return shops.filter((s) => {
    for (let i = 0; i < sets.length; i++) {
      if (covers(s.values, sets[i])) return false;
      for (let j = i + 1; j < sets.length; j++) if (covers(s.values, new Set([...sets[i], ...sets[j]]))) return false;
    }
    return true;
  });
}

// The names and contact of the last order (owner, 2026-12-26: the form remembers them), read back from the
// copy of the email kept in loaner_orders. The labels are those of amanoOrderMail.
const REMEMBER = { ticketName: 'QR割引券の店舗名（②店舗名）', representative: '代表者名', contact: 'ご担当者名', email: 'メールアドレス' };
export function lastOrderFields(body) {
  const out = {};
  for (const line of String(body || '').split('\n')) {
    for (const [k, label] of Object.entries(REMEMBER)) {
      if (out[k] === undefined && line.startsWith(`${label}：`)) out[k] = line.slice(label.length + 1).trim();
    }
  }
  return out;
}

// Button order (owner, 2026-12-26): the lower value on the lower Btn. ID, the higher on the higher one, so that
// every machine has its buttons the same way round; whole fee counts as the highest value, and a machine with
// one value leaves its second button unused. True when this machine's two values are the other way round.
export function reversedButtons(b1, b2) {
  const rank = (v) => (v === 'full' ? Infinity : v ? Number(v) : null);
  const a = rank(b1);
  const b = rank(b2);
  return (a === null && b !== null) || (a !== null && b !== null && a > b);
}
