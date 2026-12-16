// Home page, partner program section (owner, 2026-12-07): the informative page of the program; the
// application form is the second page (/partners). Texts that exist elsewhere (headline, benefits, the
// five steps, prices) are read from their own files; this file holds only the new words. Sources:
// machine price lib/site.js; first settings included and changes at extra cost: apply-values orderTerms;
// billing: partner 約款 Art. 17, 21, 23; cancellation Art. 31; reply in 7 working days: program doneBody;
// delivery 5 weeks and start 2027-02-02: program startNote; machine count: program machinesHint;
// repairs and loaner machine: portal guide.
const ja = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['お客様の"また来たい"', 'QR割引券を発行しただけでは、ご請求の対象にはなりません', '毎月の請求書をダウンロード', '日ごとのご利用データをご確認', '銀行振込'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['当サイトから、毎月の請求書をダウンロードいただけます（PDF形式）。', '貴店専用のアカウントで、日ごとのご利用データをご確認いただけます。', 'お支払いは銀行振込です（クレジットカード払いは近日対応予定）。'],
  who: '法人・個人事業主の方がお申し込みいただけます。審査が完了しましたら、お申し込みを承認いたします。',
  member: ['すでに提携店舗の方は', 'ログイン'],
  costTitle: '費用',
  monthly: {
    label: '月額固定費',
    price: '0円',
    lead: 'ご請求は、QR割引券で実際に割り引かれた金額のみ。',
    points: ['税込・手数料の上乗せなし', '使われなかった券は請求なし', '割引の上限額は貴店が決めます'],
  },
  // Costs as a price list (owner asked 2026-12-16 for one clear card): who is paid, what, how much
  start: {
    label: '開始時',
    to: 'アマノ株式会社へお支払い',
    machine: { name: 'QR割引発券機', note: '1台に2ボタン、割引は2種類まで', unit: '（税込）／1台' },
    rolls: { name: 'ロール紙', note: (set) => `1セット以上必要です（${set}）` },
  },
  pay: {
    label: '毎月',
    to: '当社へお支払い',
    name: '前月分の請求書',
    note: '月末締めで、翌月に提携店舗専用ページで発行します。銀行振込（振込手数料は貴店のご負担）。',
    price: '25日',
    unit: '発行月の支払期限',
  },
  // Five-step band title and line under it (owner's design, 2026-12-15)
  howTitle: 'ご利用開始までの流れ',
  howLead: 'お申し込みからご利用開始まで、かんたん5ステップ。',
  nextTitle: 'お申し込みのあと',
  next: [
    { n: '7営業日以内', t: '審査の結果をメールでご連絡' },
    { n: '5週間', t: 'QR割引発券機がご注文から届くまで' },
    { n: '2027年2月2日', t: 'サービス開始' },
  ],
  // Conditions as labelled points, not a second FAQ on the home page (owner, 2026-12-10); same facts as before
  faqTitle: 'ご利用のポイント',
  faq: [
    { q: '解約', a: '解約希望日の1か月前までにご連絡ください。' },
    { q: '割引額の変更', a: '提携店舗専用ページからお申し込みいただけます。設定の変更には別途費用がかかります。' },
    { q: '故障・修理', a: '保証・修理はアマノ株式会社が行います。修理中は当社の貸出機をご利用いただけます。' },
  ],
  ctaLead: '月額の見込みをシミュレーターで確認してから、お申し込みいただけます。',
};

const en = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['a reason to come back', 'Printing a ticket alone is never billed', 'Download your monthly invoices', 'daily usage', 'bank transfer'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['Download your monthly invoices as PDF files.', 'See your daily usage in your own account.', 'Pay by bank transfer (card payment coming soon).'],
  who: 'Companies and sole proprietors can apply. We review each application before approving it.',
  member: ['Already a partner?', 'Log in'],
  costTitle: 'Costs',
  monthly: {
    label: 'Fixed monthly fee',
    price: '¥0',
    lead: 'You are billed only what the QR tickets actually took off the parking fees.',
    points: ['Tax included, no fee added', 'Unused tickets are not billed', 'You set the most each ticket covers'],
  },
  start: {
    label: 'To start',
    to: 'paid to Amano Corporation',
    machine: { name: 'QR discount ticket machine', note: 'Two buttons, so up to two discounts', unit: '(tax incl.) per machine' },
    rolls: { name: 'Paper rolls', note: (set) => `At least one set is needed (${set.toLowerCase()})` },
  },
  pay: {
    label: 'Every month',
    to: 'paid to Suzue Co., Ltd.',
    name: "Invoice for the previous month",
    note: 'Totalled at month end and issued on your partner-only page the following month. Bank transfer (your shop pays the fee).',
    price: '25th',
    unit: 'due date, month of issue',
  },
  howTitle: 'Steps to get started',
  howLead: 'From application to start of use in 5 easy steps.',
  nextTitle: 'After you apply',
  next: [
    { n: 'Within 7 working days', t: 'We email you the result of the review' },
    { n: '5 weeks', t: 'From your order until the machine arrives' },
    { n: '2 February 2027', t: 'The service starts' },
  ],
  faqTitle: 'Key points',
  faq: [
    { q: 'Cancelling', a: 'Tell us at least one month before the day you want to stop.' },
    { q: 'Changing the discount', a: 'Request it on your partner-only page. A settings change costs extra.' },
    { q: 'Breakdowns and repairs', a: 'Amano Corporation handles warranty and repairs. We lend you a machine during the repair.' },
  ],
  ctaLead: 'See your monthly estimate in the simulator first, then apply.',
};

const zh = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['让顾客“还想再来”', '仅打印优惠券不会计费', '下载每月账单', '查看每日使用数据', '银行转账'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['可在本网站下载每月账单（PDF格式）。', '通过贵店专属账户查看每日使用数据。', '通过银行转账付款（信用卡付款即将开通）。'],
  who: '法人和个体经营者均可申请。审核通过后，您的申请即获批准。',
  member: ['已是合作店铺？', '登录'],
  costTitle: '费用',
  monthly: {
    label: '每月固定费用',
    price: '0日元',
    lead: '只收取二维码优惠券实际抵扣的金额。',
    points: ['含税，不加收手续费', '未使用的优惠券不收费', '优惠上限金额由贵店决定'],
  },
  start: {
    label: '开始时',
    to: '支付给 Amano 株式会社',
    machine: { name: '二维码优惠发券机', note: '每台2个按钮，最多2种优惠', unit: '（含税）／1台' },
    rolls: { name: '卷纸', note: (set) => `至少需要1套（${set}）` },
  },
  pay: {
    label: '每月',
    to: '支付给本公司',
    name: '上月账单',
    note: '月底结算，次月在合作店铺专用页面发布。银行转账（转账手续费由贵店承担）。',
    price: '25日',
    unit: '发布当月的付款期限',
  },
  howTitle: '开始使用的流程',
  howLead: '从申请到开始使用，简单5步。',
  nextTitle: '申请之后',
  next: [
    { n: '7个工作日内', t: '通过邮件通知审核结果' },
    { n: '5周', t: '从下单到二维码优惠发券机送达' },
    { n: '2027年2月2日', t: '服务开始' },
  ],
  faqTitle: '使用要点',
  faq: [
    { q: '解约', a: '请在希望解约日的1个月前通知本公司。' },
    { q: '更改优惠金额', a: '可在合作店铺专用页面申请。更改设置需另付费用。' },
    { q: '故障・维修', a: '保修和维修由 Amano 株式会社负责。维修期间本公司出借发券机。' },
  ],
  ctaLead: '可先用模拟器确认每月预估金额，再申请。',
};

const ALL = { ja, en, zh };
export const partnerProgramText = (lang) => ALL[lang] || ja;
