// Automatic katakana reading of a customer name (owner, 2026-12-20). Amano's Control monitor needs a
// フリガナ for every monthly car; Park Direct does not always give one. The reading is guessed with the
// kuromoji Japanese dictionary on our own server (names are never sent to another service). It may be
// wrong: it only has to let the car in and out, and the admin corrects it on /admin/monthly.
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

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
    const kuromoji = require('kuromoji');
    const dicPath = join(dirname(require.resolve('kuromoji/package.json')), 'dict');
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
 * Gives every active Park Direct car without a フリガナ an automatic one (kana_auto = true).
 * db: Supabase client with the secret key. Returns { filled } or { error }.
 */
export async function fillMissingKana(db) {
  const { data, error } = await db
    .from('monthly_cars')
    .select('id, customer_name')
    .eq('source', 'parkdirect')
    .eq('status', 'active')
    .is('customer_kana', null)
    .limit(300);
  if (error) return { error: error.message };
  let filled = 0;
  for (const c of data || []) {
    const kana = await autoKana(c.customer_name);
    if (!kana) continue;
    const { error: u } = await db.from('monthly_cars').update({ customer_kana: kana, kana_auto: true }).eq('id', c.id).is('customer_kana', null);
    if (u) return { error: u.message, filled };
    filled++;
  }
  return { filled };
}
