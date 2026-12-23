// Automatic katakana reading of a customer name (owner, 2026-12-20). Amano's Control monitor needs a
// フリガナ for every monthly car; Park Direct does not always give one. The reading is guessed with the
// kuromoji Japanese dictionary on our own server (names are never sent to another service). It may be
// wrong: it only has to let the car in and out, and the admin corrects it on /admin/monthly.
import { join } from 'node:path';
import kuromoji from 'kuromoji';

const LATIN = {
  A: 'エー', B: 'ビー', C: 'シー', D: 'ディー', E: 'イー', F: 'エフ', G: 'ジー', H: 'エイチ', I: 'アイ',
  J: 'ジェー', K: 'ケー', L: 'エル', M: 'エム', N: 'エヌ', O: 'オー', P: 'ピー', Q: 'キュー', R: 'アール',
  S: 'エス', T: 'ティー', U: 'ユー', V: 'ブイ', W: 'ダブリュー', X: 'エックス', Y: 'ワイ', Z: 'ゼット',
};

const toHalf = (s) => String(s ?? '').replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');

/** ひらがな → カタカナ; other characters unchanged. */
export const toKatakana = (s) => String(s ?? '').replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** Katakana, long mark, middle dot and spaces only. */
export const isKatakana = (s) => /^[ァ-ヺー・ ]+$/.test(String(s ?? ''));

/**
 * Joins dictionary tokens ({ surface_form, reading }) into one katakana reading: the dictionary reading,
 * kana as written, Latin letters spelled out (TMS → ティーエムエス), spaces kept as one space, anything
 * else (an unknown kanji, a bracket) left out. Null when nothing readable is left.
 */
export function composeReading(tokens) {
  let out = '';
  for (const t of tokens) {
    const surface = toHalf(t.surface_form);
    if (/^\s+$/.test(surface)) out += ' ';
    else if (t.reading && t.reading !== '*') out += t.reading;
    else if (/^[ぁ-ゖァ-ヺー]+$/.test(surface)) out += toKatakana(surface);
    else if (/^[A-Za-z]+$/.test(surface)) out += [...surface.toUpperCase()].map((c) => LATIN[c]).join('');
  }
  const r = out.replace(/\s+/g, ' ').trim();
  return r && isKatakana(r) ? r : null;
}

let tokenizer = null;
function getTokenizer() {
  if (!tokenizer) {
    // A plain path: the bundler turns require.resolve() into a module number. The dictionary files are
    // shipped with the routes (outputFileTracingIncludes in next.config.mjs).
    const dicPath = join(process.cwd(), 'node_modules', 'kuromoji', 'dict');
    tokenizer = new Promise((resolve, reject) => kuromoji.builder({ dicPath }).build((e, t) => (e ? reject(e) : resolve(t))));
    tokenizer.catch(() => (tokenizer = null));
  }
  return tokenizer;
}

/** Katakana reading guessed from the name, or null. */
export async function autoKana(name) {
  const text = toHalf(name).replace(/[（(][^）)]*[）)]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  const t = await getTokenizer();
  return composeReading(t.tokenize(text));
}

/**
 * Gives every active Park Direct car without a フリガナ an automatic one (kana_auto = true), except private users
 * whose reading Park Direct has to give (owner, 2026-12-23): those in ask (external_ref, from the file just read)
 * and those already open in parkdirect_faults. db: Supabase client with the secret key.
 * Returns { filled } or { error }.
 */
export async function fillMissingKana(db, ask = new Set()) {
  const { data: asked } = await db.from('parkdirect_faults').select('external_ref').eq('field', 'kana').is('resolved_at', null);
  const skip = new Set([...ask, ...(asked || []).map((f) => f.external_ref)]);
  const { data, error } = await db
    .from('monthly_cars')
    .select('id, external_ref, customer_name')
    .eq('source', 'parkdirect')
    .eq('status', 'active')
    .is('customer_kana', null)
    .limit(300);
  if (error) return { error: error.message };
  let filled = 0;
  for (const c of data || []) {
    if (skip.has(c.external_ref)) continue;
    let kana = null;
    try {
      kana = await autoKana(c.customer_name);
    } catch (e) {
      // A missing reading never stops the Park Direct sync; the next sync tries again.
      console.error('autoKana failed', e);
      return { error: e.message, filled };
    }
    if (!kana) continue;
    const { error: u } = await db.from('monthly_cars').update({ customer_kana: kana, kana_auto: true }).eq('id', c.id).is('customer_kana', null);
    if (u) return { error: u.message, filled };
    filled++;
  }
  return { filled };
}
