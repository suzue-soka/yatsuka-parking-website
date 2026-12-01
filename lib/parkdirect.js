// Park Direct 「区画状況ファイル」 (space status file) parser (owner, 2026-12-01).
//
// The file comes from Park Direct: 拠点・駐車場管理 → 駐車場情報一括更新／出力 → 出力(CSV-SJIS) or
// 出力(CSV-UTF8). One row per space. It holds no customer names and no plates; those are in the
// 顧客リスト出力 (customer list export), read by lib/parkdirect-customers.js.
// An occupied (満車) space is not always a contract: on 2026-12-01 the file had 92 occupied spaces
// while Park Direct listed 32 contracts (owner). The count is therefore shown, never used as the
// number of monthly contracts.
// Decode the bytes with decodeReport() from lib/parkingweb.js (UTF-8 or Shift_JIS).
import { splitCsvLine } from './parkingweb.js';

export const SPACE_HEADER = [
  '自社拠点管理番号',
  '自社区画管理番号',
  '区画状況',
  'シェアリング種別',
  '解約予定日',
  '満車・仮押さえ理由',
  '区画状況の変更経緯',
  '満車・仮押さえ終了予定日',
  '満車・仮押さえ終了予定日の翌日に自動で空車に変更するか',
  '入力担当者',
  '担当者の所属店舗/連絡先',
];
export const OCCUPIED = '満車';
export const VACANT = '空車';

/**
 * Returns { rows, problems, summary }.
 * summary: total spaces, occupied (区画状況 = 満車), vacant (空車), other (any other 区画状況, by name),
 * reasons (occupied spaces by 満車・仮押さえ理由, '' = none written), cancellations (rows with a 解約予定日).
 * problems: the file is not a space status file, or a row cannot be read; nothing should be used then.
 */
export function parseSpaceStatus(text) {
  const lines = String(text ?? '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim() !== '');
  const problems = [];
  const rows = [];
  const header = lines.length ? splitCsvLine(lines[0]).map((h) => h.trim()) : [];
  if (header.length !== SPACE_HEADER.length || SPACE_HEADER.some((h, i) => header[i] !== h)) {
    return { rows, problems: ['header'], summary: null };
  }
  const seen = new Set();
  for (let i = 1; i < lines.length; i++) {
    const f = splitCsvLine(lines[i]).map((v) => v.trim());
    const row = {
      site: f[0] ?? '',
      space: f[1] ?? '',
      status: f[2] ?? '',
      sharing: f[3] ?? '',
      cancelDate: f[4] ?? '',
      reason: f[5] ?? '',
      history: f[6] ?? '',
      holdUntil: f[7] ?? '',
      autoVacate: f[8] ?? '',
      enteredBy: f[9] ?? '',
      contact: f[10] ?? '',
    };
    if (f.length !== SPACE_HEADER.length || !row.space || !row.status) {
      problems.push(`row:${i + 1}`);
      continue;
    }
    const key = `${row.site}/${row.space}`;
    if (seen.has(key)) problems.push(`duplicate:${row.space}`);
    seen.add(key);
    rows.push(row);
  }
  if (!rows.length && !problems.length) problems.push('empty');

  const occupied = rows.filter((r) => r.status === OCCUPIED);
  const count = (list, key) => {
    const m = new Map();
    for (const r of list) m.set(r[key], (m.get(r[key]) || 0) + 1);
    return [...m].map(([name, n]) => ({ name, count: n }));
  };
  return {
    rows,
    problems,
    summary: {
      sites: [...new Set(rows.map((r) => r.site))],
      total: rows.length,
      occupied: occupied.length,
      vacant: rows.filter((r) => r.status === VACANT).length,
      other: count(rows.filter((r) => r.status !== OCCUPIED && r.status !== VACANT), 'status'),
      reasons: count(occupied, 'reason'),
      cancellations: rows.filter((r) => r.cancelDate).map((r) => ({ space: r.space, date: r.cancelDate, status: r.status })),
    },
  };
}
