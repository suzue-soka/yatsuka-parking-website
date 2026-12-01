// Admin: monthly contracts from Park Direct (owner, 2026-12-01).
const ja = {
  nav: '月極契約（Park Direct）',
  title: '月極契約（Park Direct）',
  intro:
    'Park Directの「区画状況ファイル」を読み込み、区画の状況を表示します。表示のみで、ファイルは保存されず、満車管理の台数も変わりません。',
  how: 'Park Direct：拠点・駐車場管理 →「駐車場情報一括更新／出力」→ 出力(CSV-SJIS) または 出力(CSV-UTF8)',
  file: '区画状況ファイル（CSV）',
  submit: '読み込む',
  busy: '読込中…',
  spaces: '区画数',
  occupied: '満車',
  vacant: '空車',
  cars: (n) => `${n}台`,
  site: (s) => `自社拠点管理番号：${s}`,
  reasonsTitle: '満車の区画の内訳（満車・仮押さえ理由）',
  reasonNone: '理由の記入なし',
  otherTitle: '満車・空車以外の区画状況',
  notContracts: '「満車」の区画数は契約台数ではありません（2026年12月1日：満車92区画、Park Directの契約は32件）。',
  cancelTitle: '解約予定日のある区画',
  cancelNone: '解約予定日のある区画はありません。',
  th: ['区画', '区画状況', '解約予定日'],
  platesTitle: '契約者・車両番号（未対応）',
  plates:
    'このファイルには契約者名も車両番号もありません。契約一覧とアマノ向けの車両番号ファイルは、Park Directの「顧客リスト出力」の見本を確認してから追加します。',
  errors: {
    relogin: 'もう一度ログインしてください。',
    forbidden: '管理者のみ利用できます。',
    noFile: 'ファイルを選んでください。',
    tooBig: 'ファイルが大きすぎます（1MBまで）。',
    header: 'Park Directの「区画状況ファイル」ではありません（見出し行が一致しません）。',
    empty: '区画の行がありません。',
    rows: (list) => `読み取れない行があります：${list}`,
  },
};

const en = {
  nav: 'Monthly contracts (Park Direct)',
  title: 'Monthly contracts (Park Direct)',
  intro:
    'Reads Park Direct’s space status file and shows the state of the spaces. Display only: the file is not stored and the full-sign panel is not changed.',
  how: 'Park Direct: 拠点・駐車場管理 → 駐車場情報一括更新／出力 → 出力(CSV-SJIS) or 出力(CSV-UTF8)',
  file: 'Space status file (CSV)',
  submit: 'Read',
  busy: 'Reading…',
  spaces: 'Spaces',
  occupied: 'Occupied (満車)',
  vacant: 'Vacant (空車)',
  cars: (n) => `${n}`,
  site: (s) => `Site number: ${s}`,
  reasonsTitle: 'Occupied spaces by reason (満車・仮押さえ理由)',
  reasonNone: 'No reason written',
  otherTitle: 'Spaces with another status',
  notContracts: 'The number of occupied (満車) spaces is not the number of contracts (1 December 2026: 92 occupied spaces, 32 contracts in Park Direct).',
  cancelTitle: 'Spaces with a planned cancellation date',
  cancelNone: 'No space has a planned cancellation date.',
  th: ['Space', 'Status', 'Planned cancellation'],
  platesTitle: 'Customers and plates (not yet available)',
  plates:
    'This file holds no customer names and no plates. The contract list and the plate file for Amano will be added once a sample of Park Direct’s 顧客リスト出力 (customer list export) has been checked.',
  errors: {
    relogin: 'Please sign in again.',
    forbidden: 'Administrators only.',
    noFile: 'Choose a file.',
    tooBig: 'The file is too large (1 MB at most).',
    header: 'This is not Park Direct’s space status file (the header row does not match).',
    empty: 'The file has no space rows.',
    rows: (list) => `Some rows cannot be read: ${list}`,
  },
};

const zh = {
  nav: '月租合同（Park Direct）',
  title: '月租合同（Park Direct）',
  intro: '读取Park Direct的「区画状況ファイル」并显示车位状态。仅供显示：文件不会保存，满车管理的数字也不会改变。',
  how: 'Park Direct：拠点・駐車場管理 →「駐車場情報一括更新／出力」→ 出力(CSV-SJIS) 或 出力(CSV-UTF8)',
  file: '区画状況ファイル（CSV）',
  submit: '读取',
  busy: '读取中…',
  spaces: '车位数',
  occupied: '满车',
  vacant: '空车',
  cars: (n) => `${n}辆`,
  site: (s) => `自社拠点管理番号：${s}`,
  reasonsTitle: '满车车位明细（満車・仮押さえ理由）',
  reasonNone: '未填写理由',
  otherTitle: '满车・空车以外的车位状态',
  notContracts: '「满车」的车位数不等于合同数（2026年12月1日：满车92个车位，Park Direct的合同为32件）。',
  cancelTitle: '有预定解约日的车位',
  cancelNone: '没有预定解约日的车位。',
  th: ['车位', '车位状态', '预定解约日'],
  platesTitle: '合同人・车牌号（尚未支持）',
  plates: '此文件不含合同人姓名和车牌号。合同列表和提供给Amano的车牌文件，将在确认Park Direct「顧客リスト出力」的样本后添加。',
  errors: {
    relogin: '请重新登录。',
    forbidden: '仅限管理员使用。',
    noFile: '请选择文件。',
    tooBig: '文件过大（最大1MB）。',
    header: '不是Park Direct的「区画状況ファイル」（标题行不一致）。',
    empty: '没有车位行。',
    rows: (list) => `有无法读取的行：${list}`,
  },
};

const TEXT = { ja, en, zh };
export function parkDirectText(lang) {
  return TEXT[lang] || ja;
}
