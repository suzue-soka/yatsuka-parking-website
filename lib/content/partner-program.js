// Home page, partner program section (owner, 2026-12-07): the informative page of the program; the
// application form is the second page (/partners). Texts that exist elsewhere (headline, benefits, the
// five steps, prices) are read from their own files; this file holds only the new words. Sources:
// machine price lib/site.js; first settings included and changes at extra cost: apply-values orderTerms;
// billing: partner 約款 Art. 17, 21, 23; cancellation Art. 31; reply in 7 working days: program doneBody;
// delivery 5 to 8 weeks and start 2027-02-02: program startNote; machine count: program machinesHint;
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
  start: {
    label: '初期費用',
    unit: '（税込）／1台',
    lead: 'QR割引発券機の代金。アマノ株式会社へ直接お支払いいただきます。',
    points: (roll) => ['1台に2ボタン、割引は2種類まで', `ロール紙も1セット以上必要です（10巻セット ${roll}）`, 'ご注文後のキャンセルはできません'],
  },
  pay: {
    label: 'お支払い',
    price: '月1回',
    lead: '月末締めで、翌月に請求書を提携店舗専用ページで発行します。',
    points: ['請求書は毎月第5営業日までに公開', '支払期限は発行月の25日', '振込手数料は貴店のご負担'],
  },
  howTitle: 'ご利用の流れ',
  nextTitle: 'お申し込みのあと',
  next: [
    { n: '7営業日以内', t: '審査の結果をメールでご連絡' },
    { n: '5〜8週間', t: 'QR割引発券機がご注文から届くまで' },
    { n: '2027年2月2日', t: 'サービス開始' },
  ],
  // Conditions as labelled points, not a second FAQ on the home page (owner, 2026-12-10); same facts as before
  faqTitle: 'ご利用のポイント',
  faq: [
    { q: '解約', a: '解約希望日の1か月前までにご連絡ください。' },
    { q: '割引額の変更', a: '提携店舗専用ページからお申し込みいただけます。設定の変更は別途費用がかかります。' },
    { q: '故障・修理', a: '保証・修理はアマノ株式会社が行います。修理中は当社の貸出機をご利用いただけます。' },
    { q: '台数', a: '必要な台数をお申し込みいただけます。' },
  ],
  ctaLead: '月額の見込みをシミュレーターで確認してから、お申し込みいただけます。',
};

const en = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['want to come back', 'Printing a ticket alone is never billed', 'Download monthly invoices', 'view your daily usage data', 'bank transfer'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['Download monthly invoices in PDF format from our website.', 'Access to your own account to view your daily usage data.', 'Payment via bank transfer (credit card payment coming soon).'],
  who: 'Companies and sole proprietors can apply. Your application will be approved once it has been successfully reviewed.',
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
    unit: '(tax incl.) per machine',
    lead: 'The price of the QR discount ticket machine, paid directly to Amano Corporation.',
    points: (roll) => ['Two buttons, up to two discounts per machine', `At least one set of paper rolls is also needed (set of 10: ${roll})`, 'An order cannot be cancelled once placed'],
  },
  pay: {
    label: 'Payment',
    price: 'Once a month',
    lead: 'Closed at month end; the invoice is issued on the partner-only page the next month.',
    points: ['Invoice published by the 5th working day', 'Due on the 25th of the month of issue', 'Transfer fees are paid by your shop'],
  },
  howTitle: 'How it works',
  nextTitle: 'After you apply',
  next: [
    { n: 'Within 7 working days', t: 'The result of the review by email' },
    { n: '5 to 8 weeks', t: 'From your order until the machine arrives' },
    { n: '2 February 2027', t: 'The service starts' },
  ],
  faqTitle: 'Key points',
  faq: [
    { q: 'Cancelling', a: 'Tell us at least one month before the day you wish to end.' },
    { q: 'Changing the discount', a: 'Apply from the partner-only page. Changing the settings costs extra.' },
    { q: 'Breakdowns and repairs', a: 'Amano Corporation handles warranty and repairs. We lend you a machine during the repair.' },
    { q: 'Number of machines', a: 'Apply for as many machines as you need.' },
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
    label: '初期费用',
    unit: '（含税）／1台',
    lead: '二维码优惠发券机的价格，直接支付给 Amano 株式会社。',
    points: (roll) => ['每台2个按钮，最多2种优惠', `还需至少1套卷纸（10卷装 ${roll}）`, '下单后不能取消'],
  },
  pay: {
    label: '付款',
    price: '每月1次',
    lead: '月底结算，次月在合作店铺专用页面发布账单。',
    points: ['账单在每月第5个工作日前发布', '付款期限为发布当月25日', '转账手续费由贵店承担'],
  },
  howTitle: '使用流程',
  nextTitle: '申请之后',
  next: [
    { n: '7个工作日内', t: '通过邮件通知审核结果' },
    { n: '5〜8周', t: '从下单到二维码优惠发券机送达' },
    { n: '2027年2月2日', t: '服务开始' },
  ],
  faqTitle: '使用要点',
  faq: [
    { q: '解约', a: '请在希望解约日的1个月前通知本公司。' },
    { q: '更改优惠金额', a: '可在合作店铺专用页面申请。更改设置需另付费用。' },
    { q: '故障・维修', a: '保修和维修由 Amano 株式会社负责。维修期间本公司出借发券机。' },
    { q: '台数', a: '可按需要的台数申请。' },
  ],
  ctaLead: '可先用模拟器确认每月预估金额，再申请。',
};

const ALL = { ja, en, zh };
export const partnerProgramText = (lang) => ALL[lang] || ja;
