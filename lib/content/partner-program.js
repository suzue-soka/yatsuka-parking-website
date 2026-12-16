// Home page, partner program section (owner, 2026-12-07): the informative page of the program; the
// application form is the second page (/partners). Texts that exist elsewhere (headline, benefits, the
// five steps, prices) are read from their own files; this file holds only the new words. Sources:
// machine price lib/site.js; first settings included and changes at extra cost: apply-values orderTerms;
// billing: partner 約款 Art. 17, 21, 23; cancellation Art. 31; reply in 7 working days: program doneBody;
// delivery 5 weeks and start 2027-02-02: program startNote; machine count: program machinesHint;
// repairs and loaner machine: portal guide.
const ja = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['お客様の「また来たい」', 'QR割引券を発行しただけでは、ご請求の対象にはなりません', '毎月の請求書をダウンロード', '日ごとのご利用データをご確認', '銀行振込', '貴店のロゴを当サイトのトップページに掲載'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['当サイトから、毎月の請求書をダウンロードいただけます（PDF形式）。', '貴店専用のアカウントで、日ごとのご利用データをご確認いただけます。', 'お支払いは銀行振込です（クレジットカード払いは近日対応予定）。', 'ご希望の場合、貴店のロゴを当サイトのトップページに掲載します。'],
  who: '法人・個人事業主の方がお申し込みいただけます。審査が完了しましたら、お申し込みを承認いたします。',
  member: ['すでに提携店舗の方は', 'ログイン'],
  // The machine beside the key points (owner 2026-12-16: big photo, no prices on the home card; prices are in
  // the /partners order step)
  machine: { name: 'QR割引発券機', note: '1台に2ボタン、割引は2種類まで' },
  // Amano's sample ticket beside the machine (owner, 2026-12-17)
  ticket: { name: 'QR割引券（見本）', alt: 'アマノ株式会社のQR割引券の見本。谷塚駅東口共同駐車場、サンプル食堂、サービス券、割引金額 全額割引、QRコード、当日限り有効' },
  // Five-step band title and line under it (owner's design, 2026-12-15)
  howTitle: 'ご利用開始までの流れ',
  howLead: 'お申し込みからご利用開始まで、かんたん5ステップ。',
  // Reasons to apply now, as short labelled points (owner 2026-12-16: the card's job is the apply click; no
  // timeline tied to February, no prices). Sources: review 7 working days program doneBody; change on the
  // partner page orderTerms/guide; repairs and loaner portal guide; cancellation 約款 Art. 31
  faqTitle: 'ご利用のポイント',
  faq: [
    { q: '審査は7営業日以内', a: '結果をメールでご連絡します。' },
    { q: '割引額はあとから変更できます', a: '提携店舗専用ページからお申し込みいただけます。' },
    { q: '故障・修理', a: '保証・修理はアマノ株式会社が行います。修理中は当社の貸出機をご利用いただけます。' },
    { q: '解約', a: '解約希望日の1か月前までにご連絡ください。' },
  ],
  ctaLead: '月額の見込みをシミュレーターで確認してから、お申し込みいただけます。',
};

const en = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['a reason to come back', 'Printing a ticket alone is never billed', 'Download your monthly invoices', 'daily usage', 'bank transfer', 'Show your logo on our home page'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['Download your monthly invoices as PDF files.', 'See your daily usage in your own account.', 'Pay by bank transfer (card payment coming soon).', 'Show your logo on our home page, if you wish.'],
  who: 'Companies and sole proprietors can apply. We review each application before approving it.',
  member: ['Already a partner?', 'Log in'],
  machine: { name: 'QR discount ticket machine', note: 'Two buttons, so up to two discounts' },
  ticket: { name: 'QR discount ticket (sample)', alt: 'Sample QR discount ticket from Amano Corporation, in Japanese: car park name, shop name, service ticket, discount amount full fee, QR code, valid on the day of issue' },
  howTitle: 'Steps to get started',
  howLead: 'From application to start of use in 5 easy steps.',
  faqTitle: 'Key points',
  faq: [
    { q: 'Review within 7 working days', a: 'We email you the result.' },
    { q: 'Change the discount later', a: 'Request it on your partner-only page.' },
    { q: 'Breakdowns and repairs', a: 'Amano Corporation handles warranty and repairs. We lend you a machine during the repair.' },
    { q: 'Cancelling', a: 'Tell us at least one month before the day you want to stop.' },
  ],
  ctaLead: 'See your monthly estimate in the simulator first, then apply.',
};

const zh = {
  // Words of the intro shown in bold on the home tile (owner, 2026-12-07)
  marks: ['让顾客“还想再来”', '仅打印优惠券不会计费', '下载每月账单', '查看每日使用数据', '银行转账', '在本网站首页展示贵店标志'],
  // More rows of the navy card (owner's wording, 2026-12-07)
  more: ['可在本网站下载每月账单（PDF格式）。', '通过贵店专属账户查看每日使用数据。', '通过银行转账付款（信用卡付款即将开通）。', '如有需要，可在本网站首页展示贵店标志。'],
  who: '法人和个体经营者均可申请。审核通过后，您的申请即获批准。',
  member: ['已是合作店铺？', '登录'],
  machine: { name: '二维码优惠发券机', note: '每台2个按钮，最多2种优惠' },
  ticket: { name: '二维码优惠券（样本）', alt: 'Amano 株式会社的二维码优惠券样本（日文）：停车场名称、店铺名称、服务券、优惠金额全额、二维码、当日有效' },
  howTitle: '开始使用的流程',
  howLead: '从申请到开始使用，简单5步。',
  faqTitle: '使用要点',
  faq: [
    { q: '7个工作日内完成审核', a: '通过邮件通知结果。' },
    { q: '之后可更改优惠金额', a: '可在合作店铺专用页面申请。' },
    { q: '故障・维修', a: '保修和维修由 Amano 株式会社负责。维修期间本公司出借发券机。' },
    { q: '解约', a: '请在希望解约日的1个月前通知本公司。' },
  ],
  ctaLead: '可先用模拟器确认每月预估金额，再申请。',
};

const ALL = { ja, en, zh };
export const partnerProgramText = (lang) => ALL[lang] || ja;
