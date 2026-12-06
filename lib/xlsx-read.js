// Reads the cell values of an .xlsx file (a zip of XML files) without a library: enough for
// Park Direct's 送金明細 file (inline strings and numbers; shared strings are also read).
// readXlsx(buffer) → [{ name, rows }], rows[r][c] = string | number | null (0-based, A = 0).
import { inflateRawSync } from 'node:zlib';

const MAX_FILE = 8 * 1024 * 1024;

/** Files of a zip as { path: Buffer }. Stored and deflated entries only. */
export function unzip(buf) {
  let end = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  }
  if (end < 0) throw new Error('not a zip file');
  const count = buf.readUInt16LE(end + 10);
  let p = buf.readUInt32LE(end + 16);
  const files = {};
  for (let n = 0; n < count; n += 1) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('zip directory damaged');
    const method = buf.readUInt16LE(p + 10);
    const csize = buf.readUInt32LE(p + 20);
    const usize = buf.readUInt32LE(p + 24);
    const nlen = buf.readUInt16LE(p + 28);
    const xlen = buf.readUInt16LE(p + 30);
    const clen = buf.readUInt16LE(p + 32);
    const off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen);
    p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) continue;
    if (usize > MAX_FILE) throw new Error(`zip entry too big: ${name}`);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28);
    const raw = buf.subarray(start, start + csize);
    if (method === 0) files[name] = raw;
    else if (method === 8) files[name] = inflateRawSync(raw, { maxOutputLength: MAX_FILE });
    else throw new Error(`zip method ${method} not supported: ${name}`);
  }
  return files;
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const text = (s) => s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-z]+);/g, (m, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1] === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e] ?? m);
const attr = (tag, name) => (tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`)) || [])[1];
const tTexts = (xml) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => text(m[1])).join('');
const colIndex = (ref) => {
  let n = 0;
  for (const ch of ref.replace(/[0-9]/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
};

export function readXlsx(buf) {
  const files = unzip(buf);
  const get = (path) => files[path.replace(/^\//, '')]?.toString('utf8');
  const wb = get('xl/workbook.xml');
  if (!wb) throw new Error('not an xlsx file');
  const rels = {};
  for (const m of (get('xl/_rels/workbook.xml.rels') || '').matchAll(/<Relationship\s[^>]*>/g)) {
    const target = attr(m[0], 'Target');
    rels[attr(m[0], 'Id')] = target.startsWith('/') ? target : `xl/${target}`;
  }
  const shared = [...(get('xl/sharedStrings.xml') || '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => tTexts(m[1]));
  const sheets = [];
  for (const m of wb.matchAll(/<sheet\s[^>]*>/g)) {
    const xml = get(rels[attr(m[0], 'r:id')] || '');
    if (!xml) continue;
    const rows = [];
    for (const row of xml.matchAll(/<row\s[^>]*>([\s\S]*?)<\/row>/g)) {
      for (const c of row[1].matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attr(c[1], 'r');
        const type = attr(c[1], 't') || 'n';
        const body = c[2] || '';
        const v = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
        let value = null;
        if (type === 'inlineStr') value = tTexts(body);
        else if (type === 's') value = v != null ? shared[Number(v)] ?? null : null;
        else if (type === 'str') value = v != null ? text(v) : null;
        else if (v != null && v !== '') value = Number(v);
        if (value === '' || value == null) continue;
        const r = Number(ref.replace(/[A-Z]/g, '')) - 1;
        (rows[r] ||= [])[colIndex(ref)] = value;
      }
    }
    sheets.push({ name: text(attr(m[0], 'name')), rows: Array.from(rows, (r) => Array.from(r || [], (v) => v ?? null)) });
  }
  return sheets;
}
