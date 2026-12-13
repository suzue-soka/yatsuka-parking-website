// Admin: questions asked before an action, and database messages as plain sentences (audit, 2026-12-13).
const ja = {
  approveChange: '申請の内容を登録情報に反映します。よろしいですか？',
  rejectChange: 'この変更申請を見送ります。よろしいですか？',
  casePaid: (nos) =>
    nos.length ? `この受付を「入金済み」にします。発行済みの請求書（${nos.join('、')}）も入金済みになります。よろしいですか？` : 'この受付を「入金済み」にします。よろしいですか？',
  issueAgain: (nos) => `この受付には発行済みの請求書（${nos.join('、')}）があります。もう1枚発行します。よろしいですか？`,
  autoOn: '下書きの作成と同時に、請求書を公開してメールで送るようになります。自動公開をオンにしますか？',
  autoYes: 'オンにする',
  back: '戻る',
  carMoved: (name) => `${name}の契約車両を「Park Directへ移行済み」にします。よろしいですか？`,
  carCancelled: (name) => `${name}の契約車両を「解約」にします。よろしいですか？`,
  statusDone: (s) => `対応状況を「${s}」にしました。`,
  cancelled: '請求書を取り消しました。',
  overdue: '期限超過',
  phoneCall: '電話をかける',
  filter: { search: '契約者・区画・車両・車両番号で検索', all: 'すべて', count: (n, all) => `${n}／${all}件`, none: '該当する車両はありません。' },
  err: {
    decision: '承認するか見送るかを、ボタンで選んでください。',
    answer: '回答を入力してください。',
    gone: 'ほかの画面で処理済みか、見つかりません。最新の状態を確認してください。',
    state: '今の状態では、この操作はできません。最新の状態を確認してください。',
    date: '日付を確認してください。',
    future: '日付は今日以前にしてください。',
    endBeforeNotice: '契約終了日は、通知を受けた日以降にしてください。',
    beforeEnd: '契約終了日より前は送れません。',
    amount: '金額を確認してください（1円以上）。',
    email: 'メールアドレスを確認してください。',
    required: '未入力の項目があります。',
    noIds: '空いているBtn. IDがありません（01〜90）。',
    notAllowed: 'この操作はできません。ログインし直してください。',
    noneTicked: '公開する請求書にチェックを入れてください。',
    other: '保存できませんでした。もう一度お試しください。',
    detail: '詳細：',
  },
};

const en = {
  approveChange: 'Apply these changes to the partner’s information?',
  rejectChange: 'Decline this change request?',
  casePaid: (nos) => (nos.length ? `Mark this case as paid? The issued invoices (${nos.join(', ')}) are also marked as paid.` : 'Mark this case as paid?'),
  issueAgain: (nos) => `This case already has an issued invoice (${nos.join(', ')}). Issue another one?`,
  autoOn: 'Invoices will be published and emailed as soon as the drafts are created. Turn automatic publishing on?',
  autoYes: 'Turn on',
  back: 'Go back',
  carMoved: (name) => `Mark the car of ${name} as moved to Park Direct?`,
  carCancelled: (name) => `Mark the car of ${name} as cancelled?`,
  statusDone: (s) => `Status changed to “${s}”.`,
  cancelled: 'The invoice has been cancelled.',
  overdue: 'Overdue',
  phoneCall: 'Call',
  filter: { search: 'Search customer, space, vehicle or plate', all: 'All', count: (n, all) => `${n} of ${all}`, none: 'No matching cars.' },
  err: {
    decision: 'Choose approve or decline with the buttons.',
    answer: 'Enter the reply.',
    gone: 'This was already handled on another screen, or it was not found. Check the latest state.',
    state: 'This cannot be done in the current state. Check the latest state.',
    date: 'Check the date.',
    future: 'The date must be today or earlier.',
    endBeforeNotice: 'The end date must be on or after the notice date.',
    beforeEnd: 'This cannot be sent before the end date.',
    amount: 'Check the amount (1 yen or more).',
    email: 'Check the email address.',
    required: 'Some entries are missing.',
    noIds: 'No free Btn. IDs are left (01 to 90).',
    notAllowed: 'This is not allowed. Please log in again.',
    noneTicked: 'Tick the invoices to publish.',
    other: 'Could not save. Please try again.',
    detail: 'Details: ',
  },
};

const zh = {
  approveChange: '将申请内容反映到登记信息。确定吗？',
  rejectChange: '不采纳此变更申请。确定吗？',
  casePaid: (nos) => (nos.length ? `将此受理设为「已付款」。已开具的账单（${nos.join('、')}）也会设为已付款。确定吗？` : '将此受理设为「已付款」。确定吗？'),
  issueAgain: (nos) => `此受理已有开具的账单（${nos.join('、')}）。再开具一张吗？`,
  autoOn: '创建草稿的同时，账单将自动发布并通过邮件发送。要开启自动发布吗？',
  autoYes: '开启',
  back: '返回',
  carMoved: (name) => `将${name}的合同车辆标记为「已转至Park Direct」。确定吗？`,
  carCancelled: (name) => `将${name}的合同车辆标记为「解约」。确定吗？`,
  statusDone: (s) => `处理状态已改为「${s}」。`,
  cancelled: '账单已取消。',
  overdue: '逾期',
  phoneCall: '拨打电话',
  filter: { search: '按合同人、车位、车辆或车牌号搜索', all: '全部', count: (n, all) => `${n}／${all}条`, none: '没有符合的车辆。' },
  err: {
    decision: '请用按钮选择批准或不采纳。',
    answer: '请输入回复。',
    gone: '已在其他页面处理，或找不到。请确认最新状态。',
    state: '当前状态下无法进行此操作。请确认最新状态。',
    date: '请确认日期。',
    future: '日期必须是今天或更早。',
    endBeforeNotice: '合同终止日必须在收到通知之日或之后。',
    beforeEnd: '合同终止日之前无法发送。',
    amount: '请确认金额（1日元以上）。',
    email: '请确认邮箱地址。',
    required: '有未填写的项目。',
    noIds: '没有可用的Btn. ID（01〜90）。',
    notAllowed: '无法进行此操作。请重新登录。',
    noneTicked: '请勾选要发布的账单。',
    other: '无法保存。请重试。',
    detail: '详细：',
  },
};

const TEXT = { ja, en, zh };
export const askText = (lang) => TEXT[lang] || ja;

// Code of the action, or message of the database, to the sentence that explains it.
const RULES = [
  [/^decision$/, 'decision'],
  [/^answer$/, 'answer'],
  [/^none selected$/, 'noneTicked'],
  [/^before the end date$/, 'beforeEnd'],
  [/cannot be before the notice date/, 'endBeforeNotice'],
  [/in the future/, 'future'],
  [/: required$|are required|note required|name required|please enter a note/, 'required'],
  [/^(date|month)$|enter the (refund )?date/, 'date'],
  [/^email$|no email address/, 'email'],
  [/amount (must be|required)/, 'amount'],
  [/no free Btn\. ID/, 'noIds'],
  [/admin only|not allowed|JWT/, 'notAllowed'],
  [/not found|already (reviewed|decided|confirmed|ordered)/, 'gone'],
  [/^status$|unknown status|not approved|not payable|not open|not issued|not waiting|already emailed|was not emailed yet|only partly paid|no open overpayment|can be marked moved/, 'state'],
];
// Text written for the reader (in Japanese or Chinese, or an English sentence) is shown as it is; an unknown
// technical message follows a plain sentence, so that it can still be reported.
export function plainError(lang, msg) {
  const e = askText(lang).err;
  const m = String(msg || '').trim();
  const rule = RULES.find(([re]) => re.test(m));
  if (rule) return e[rule[1]];
  if (/[\u3040-\u30ff\u4e00-\u9fff]/.test(m) || /^[A-Z][a-z].*\s.*[.!?]$/.test(m)) return m;
  return m ? `${e.other}${lang === 'en' ? ' ' : ''}${lang === 'en' ? `(${e.detail}${m})` : `（${e.detail}${m}）`}` : e.other;
}
