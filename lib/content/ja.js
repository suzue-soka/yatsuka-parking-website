// 日本語（公式）。料金・規約の内容はこの日本語版が正です。
const ja = {
  name: '谷塚駅東口共同駐車場',
  description:
    '谷塚駅東口から徒歩約3分、24時間営業・収容300台の自走式立体駐車場。時間貸し・月極駐車場、EV充電、タイムズカーシェア。高さ制限2.10mで大型車・SUVも駐車可能。',
  meta: {
    title: '谷塚駅の駐車場・月極駐車場｜谷塚駅東口共同駐車場',
    template: '%s｜谷塚駅東口共同駐車場',
    skip: '本文へスキップ',
    ogAlt: '谷塚駅東口共同駐車場の外観',
  },
  walk: '谷塚駅 東口から徒歩約3分',
  addressFull: '埼玉県草加市瀬崎1丁目7-20',
  owner: { name: '株式会社鈴江', address: '埼玉県草加市瀬崎1-7-20' },
  support: { name: 'AMSお客様さぽーとセンター', operator: 'アマノマネジメントサービス株式会社', hours: '24時間・365日', tel: '0120-951-365', telHref: 'tel:0120951365', telLabel: 'フリーダイヤル', codeNote: 'お電話では音声案内に従い事業地番号「04672」を入力してください（精算機のインターホンでは不要）。' },
  yen: (n) => `${n}円`,

  nav: {
    rates: '料金',
    calc: '料金を計算',
    access: 'アクセス',
    monthly: '月極契約',
    support: 'お困りのときは',
    partners: '提携店舗',
    partnerApply: '提携店舗のお申し込み',
    login: '提携店舗ログイン',
    myPage: '提携店舗ページへ',
    adminPage: '管理画面へ',
    logout: 'ログアウト',
    menu: 'メニュー',
    menuOpen: 'メニューを開く',
    mainMenu: 'メインメニュー',
    mainMenuMobile: 'メインメニュー（モバイル）',
    quick: 'よく使うメニュー',
    call: '電話する',
    toTop: 'トップへ',
    language: '言語',
  },

  hero: {
    eyebrow: '埼玉県草加市・東武スカイツリーライン 谷塚駅',
    h1: ['谷塚駅すぐの', '立体駐車場', '月極', '時間貸し'],
    lead: 'どちらもご利用いただけます。',
    cta: { rates: '料金を見る', calc: '料金を計算する', access: 'アクセス', monthly: '月極契約' },
    // One inner list per row.
    facts: [
      ['24時間営業', '収容300台', 'EV充電', 'カーシェア'],
      ['駅から徒歩約3分', '屋内駐車場', 'エレベーター', 'トイレ'],
      ['防犯カメラ', 'ALSOK警備'],
    ],
    imgAlt: '谷塚駅東口共同駐車場の外観。自走式立体駐車場です',
  },

  news: {
    title: 'お知らせ',
    all: 'お知らせ一覧へ',
    back: '← お知らせ一覧',
    metaDesc: '谷塚駅東口共同駐車場からの工事・メンテナンス・料金改定などのお知らせです。',
    categories: { お知らせ: 'お知らせ', 工事: '工事', メンテナンス: 'メンテナンス', 料金改定: '料金改定' },
    translationNote: '',
  },

  rates: {
    payTitle: 'お支払い方法',
    payAt: '出口精算機',
    payFoot: ['領収書は精算時に発行します'],
    payCash: '1,000円札と硬貨がご利用いただけます。',
    payAvailable: 'ご利用いただけます',
    title: '料金',
    subtitle: '谷塚駅東口共同駐車場（時間貸し）',
    subtitlePc: '時間貸し',
    taxPc: '税込です',
    max: '最大料金',
    cards: [
      { key: 'day', band: '昼間', hours: '8:00〜22:00', price: '100', per: '20分', cap: '1,200', accent: true },
      { key: 'night', band: '夜間', hours: '22:00〜翌8:00', price: '100', per: '60分', cap: '600', accent: false },
    ],
    notes: [
      '税込',
      'お支払い：現金（1,000円札と硬貨のみ）。2027年2月2日からクレジットカード・電子マネーも可',
      '2027年2月2日から昼間（8:00〜22:00）は15分100円。最大料金と夜間は変わりません。',
    ],
  },

  calc: {
    title: '駐車料金シミュレーター',
    pcNote: '提携店舗の割引は含みません',
    intro: '入庫・出庫の予定日時（24時間表記）から料金の目安を計算します。',
    arrive: '入庫予定',
    leave: '出庫予定',
    date: (l) => `${l}の日付`,
    hour: (l) => `${l}の時（24時間表記）`,
    minute: (l) => `${l}の分`,
    from: '入庫から',
    preset: (h) => `${h}時間`,
    estimate: '料金の目安（税込）',
    free: (n) => `入庫後${n}分以内のため無料`,
    duration: '駐車時間',
    day: '昼間料金',
    night: '夜間料金',
    kinds: { day: '昼間', night: '夜間' },
    breakdown: (n) => `時間帯ごとの内訳（${n}件）`,
    th: ['時間帯', '日時', '時間', '料金'],
    capped: '最大料金適用',
    units: (n) => `${n}単位`,
    nextDay: (s) => `翌${s}`,
    longStay: (h, tel) => `${h}時間を超える場合は、事前にAMSお客様さぽーとセンター（フリーダイヤル ${tel}・事業地番号 04672）へご連絡ください。`,
    errors: {
      invalid: '入庫・出庫の日付を入力してください。',
      order: '出庫予定は入庫予定より後の日時を指定してください。',
    },
    notes: [
      '目安です。精算機の表示が優先されます。',
      '単位時間（昼間20分、2027年2月2日以降の入庫は昼間15分・夜間60分）は入庫時刻から数え、各単位は始まる時間帯の料金で計算します。端数は1単位に切り上げます。',
      '最大料金は時間帯ごとに適用（昼間 8:00〜22:00 は1,200円、夜間 22:00〜翌8:00 は600円）。',
    ],
    monthlyNote: ['提携店舗の割引は含みません。長期のご利用は', '月極駐車場', 'へ。'],
  },

  access: {
    title: 'アクセス',
    items: ['東武スカイツリーライン 谷塚駅 東口から徒歩約3分', '正面：入口2か所・出口2か所', '裏側：入口1か所（日光街道から直接入れます）', '高さ制限 2.10m'],
    directions: 'Google マップで道順を見る',
    mapTitle: '谷塚駅東口共同駐車場の地図',
    navNote: '',
  },

  facility: {
    title: '施設のご案内',
    showAll: (n) => `すべて見る（${n}項目）`,
    showLess: '閉じる',
    items: [
      { icon: 'h24', t: '24時間営業', d: '年中無休' },
      { icon: 'station', t: '駅から徒歩約3分', d: '東武伊勢崎線 パーク＆ライドに便利' },
      { icon: 'capacity', t: '収容300台', d: '自走式・4フロア＋屋上' },
      { icon: 'max', t: '最大料金あり', d: '昼1,200円・夜600円' },
      { icon: 'size', t: '車両サイズ', d: '高さ2.10m・長さ5.0m・幅1.9m', href: '#vehicles' },
      { icon: 'ticketless', t: '車番認証システム', d: '駐車券なしで入庫', note: '2027年2月2日から' },
      { icon: 'monthly', t: '月極契約あり', d: '月単位のご契約', href: '#monthly' },
      { icon: 'partner', t: '提携店舗割引あり', d: '店舗のご利用で割引' },
      { icon: 'support', t: '24時間サポート', d: 'インターホン・フリーダイヤル', href: '#support' },
      { icon: 'wheelchair', t: '車いす使用者用区画', d: '1台（1A地上階）' },
      { icon: 'toiletAccessible', t: 'トイレあり', d: '男子・女子・障害者用' },
      { icon: 'elevator', t: 'エレベーター', d: '1A〜4A・RA' },
      { icon: 'card', t: 'クレジットカード', d: 'Visa・Mastercard・JCB・American Express・Diners Club', brands: ['Visa', 'Mastercard', 'JCB', 'American Express', 'Diners Club'], note: '2027年2月2日から' },
      { icon: 'emoney', t: '電子マネー', d: '交通系IC（PASMO・Suica 等）・nanaco・楽天Edy・WAON・iD・QUICPay', brands: ['交通系IC（PASMO・Suica 等）', 'nanaco', '楽天Edy', 'WAON', 'iD', 'QUICPay'], note: '2027年2月2日から' },
      { icon: 'cash', t: '現金', d: '1,000円札と硬貨のみ', brands: ['1,000円札と硬貨のみ'], note: '' },
      { icon: 'receipt', t: '領収書', d: '精算時に発行' },
      { icon: 'ev', t: 'EV・PHV充電', d: '4台 6kW普通充電' },
      { icon: 'carshare', t: 'タイムズカーシェア', d: '2Aに専用区画 2台あり' },
      { icon: 'camera', t: '防犯カメラ', d: '場内に設置' },
      { icon: 'security', t: 'ALSOK警備', d: '24時間監視' },
    ],
    sideAlt: '駐車場の側面。各階に駐車スペースがあります',
    cornerAlt: '駐車場の角から見た外観',
  },

  vehicles: {
    // PC: the same compact row as on the entrance sign (owner, 2026-11-27).
    limitsTitle: 'ご利用いただけない車両',
    limits: [
      { icon: 'length', label: '全長', value: '5.0mを超える' },
      { icon: 'width', label: '全幅', value: '1.9mを超える' },
      { icon: 'height', label: '高さ', value: '2.10mを超える' },
      { icon: 'clearance', label: '最低地上高', value: '15cmを下回る' },
      { icon: 'load', label: '最大積載量', value: '2.0tを超える' },
    ],
    title: '駐車できる車両',
    example: '例：',
    ngLabel: 'ご利用いただけない車両：',
    ok: [
      { name: '軽自動車', size: '長さ3.4m未満・車幅1.48m未満', ex: 'アルト、N-BOX、タント、ワゴンR、ムーヴ、ハスラー、デイズ など' },
      { name: 'コンパクトカー', size: '長さ4.3m未満・車幅1.7m未満', ex: 'アクア、フィット、ノート、フリード、スイフト、ソリオ、パッソ など' },
      { name: '中型車', size: '長さ4.8m未満・車幅1.8m未満', ex: 'プリウス、カローラ、インプレッサ、アクセラ など' },
      { name: 'ワンボックス', size: '長さ4.8m未満・車幅1.8m未満', ex: 'ヴォクシー、セレナ、ノア、ステップワゴン、エスクァイア など' },
      { name: '大型車・SUV', size: '長さ5.0m未満・車幅1.9m未満', ex: 'クラウン、アルファード、ヴェルファイア、ハリアー、エクストレイル、CX-5、フォレスター など' },
    ],
    ng: ['トラック・大型重量車両全般', 'バイク（二輪車全般）'],
    sep: '、',
  },

  monthly: {
    company: '株式会社ニーリー',
    telLabel: 'お問い合わせ',
    telHours: '24時間受付',
    title: '月極駐車場',
    fee: '月額使用料',
    feeNote: '（税込・管理費等含む）',
    initial: '初期費用',
    initialNote: '（税込・お申し込み時のみ）',
    tags: ['24H', '屋内', '大型車・SUV', '区画フリー', 'オンライン契約', 'クレジットカードOK', '満車時も契約者様のスペース確保'],
    stepsTitle: 'お申し込みの流れ',
    steps: ['Park Directで空き確認', 'オンライン申込・審査', '電子契約・ご利用開始'],
    cta: 'Park Directで空き確認・申込',
    note: '月極駐車場の契約・お支払いは Park Direct（株式会社ニーリー）が取り扱います。',
  },

  // Contact line of each managing company (owner, 2026-12-05): the pill label, shared by all three
  contactLabel: 'お問い合わせ',

  help: {
    title: 'お困りのときは',
    hoursShort: '24時間',
    siteNoLabel: '事業地番号',
    intercom: '精算機のインターホンでも対応します。',
  },

  partnerBand: {
    // Home card: short and persuasive, the details are on /partners (owner, 2026-12-02)
    title: '提携店舗を募集しています',
    text: 'QR割引券を渡すだけ。申込から利用状況・請求の確認までオンラインで完結します。',
    cta: 'お見積もり・お申し込み',
    contact: 'お問い合わせ：',
    hours: '平日 10:00〜17:00・オペレーターが対応',
    features: [
      { t: '集客・来店促進', d: '駐車料金を気にせず、お車で来店できます。' },
      { t: '利用状況をいつでも確認', d: '利用件数を日ごとに確認できます。' },
      { t: '請求書をオンラインで', d: '毎月の適格請求書をPDFで取得、銀行振込でお支払い。' },
      { t: 'QR割引発券機の導入も簡単', d: 'アマノ株式会社が設定済みのQR割引発券機をお届けします。' },
    ],
  },

  validator: {
    name: '省スペース型QRコード割引券発行機',
    alt: '省スペース型QRコード割引券発行機。白い本体の上面に「1」「2」の青いボタンがあります',
    priceNote: '（税込）',
    points: [
      '2ボタンで2種類の割引',
      'レジ横に置けるサイズ',
      '消耗品はアマノ公式ショップで',
        ],
    // Compatible paper roll and shop prices (owner, 2026-12-02, from the Amano shop page), one row per set with a
    // button to its shop page (owner, 2026-12-06)
    paper: { text: '適合ロール紙 SP-7（幅57.5mm・長さ65m）。1巻で約810枚（券の長さ80mm）。', items: [{ name: '10巻セット', price: '3,630円' }, { name: '60巻セット', price: '17,424円' }], cta: 'ショップで見る' },
  },

  security: {
    title: 'セキュリティ',
    items: [
      { t: '二段階認証', d: 'ログイン時に、スマートフォンの認証アプリ（Google Authenticator など）の確認コードで本人確認します。' },
      { t: 'データ分離', d: '自店舗の情報のみ閲覧できます。' },
    ],
  },

  faq: {
    title: 'よくあるご質問',
    items: [
      { q: '駐車料金を事前に確認できますか？', a: '「料金を計算する」で、入庫・出庫の予定日時から目安を確認できます。精算機の表示が優先されます。' },
      { q: '時間貸しの支払方法は？', a: '現金（1,000円札と硬貨のみ。5,000円札・10,000円札は不可）。2027年2月2日から、クレジットカード（Visa・Mastercard・JCB・American Express・Diners Club）と電子マネー（交通系IC（PASMO・Suica 等）・nanaco・楽天Edy・WAON・iD・QUICPay）も使えます。' },
      { q: '車番認証システム（2027年2月2日から）でナンバーが読み取れなかったときは？', a: '出口精算機のインターホン、またはフリーダイヤル 0120-951-365（事業地番号 04672）へ。入場記録を確認して料金をご案内します。' },
      { q: '精算機のトラブルや事故のときは？', a: '精算機のインターホン、またはフリーダイヤル 0120-951-365（事業地番号 04672）で、AMSお客様さぽーとセンターに24時間つながります。' },
      { q: '電気自動車の充電はできますか？', a: '6kWの普通充電器が4台あります。Terra Charge アプリでご利用ください。' },
      { q: '大きな車でも停められますか？', a: '高さ2.10m・長さ5.0m・車幅1.9m以下の車両が駐車できます。トラック・大型重量車両・バイクは不可です。' },
      { q: '月極駐車場の申込方法は？', a: 'Park Direct（パークダイレクト）でオンラインで空き確認・申込ができます。契約・お支払いは Park Direct（株式会社ニーリー）が取り扱います。' },
    ],
  },

  partnersPage: {
    // Placeholder logos on the home page until real shops are listed (owner, 2026-11-30)
    placeholders: ['あなたのお店の名前', 'あなたのレストランの名前', 'あなたのクリニックの名前'],
    comingSoon: '近日公開…',
    title: '提携店舗のご案内',
    metaDesc: '谷塚駅東口共同駐車場の提携店舗制度のご案内です。',
    intro: '提携店舗のご利用で、店舗が駐車料金を負担します。各店舗でお申し出ください。QR割引券は発行日当日の23:59まで有効です。',
    loginTitle: '提携店舗の皆様',
    loginDesc: 'ご利用明細・請求書の確認はこちらから',
  },

  privacy: {
    cameraTitle: '防犯カメラ',
    cameraText: '場内に防犯カメラを設置しています。録画映像は犯罪の予防と安全確保のために利用し、入口・出口の映像は10日間、その他の映像は30日間保存した後、自動的に消去します。法令に基づく場合を除き、映像を第三者に提供しません。利用者からの映像の閲覧・提供のご依頼には応じられません。場内で被害に遭われた場合は警察に届け出てください。当社は警察からの要請に応じて映像を提供します（駐車場利用規約 第15条）。',
    title: 'プライバシーポリシー',
    body: 'プライバシーポリシーは準備中です。',
    contact: (owner, tel) => [`個人情報の取扱いに関するお問い合わせは、${owner}（TEL `, tel, '）までご連絡ください。'],
  },

  footer: {
    line: '谷塚駅 東口から徒歩約3分・24時間営業・収容300台',
    operator: '運営',
    telHours: '（平日 10:00〜17:00・オペレーターが対応）',
    telHoursInline: '、平日 10:00〜17:00・オペレーターが対応',
    links: { rates: '料金', access: 'アクセス', monthly: '月極駐車場', news: 'お知らせ', partners: '提携店舗のご案内', login: '提携店舗ログイン', terms: '駐車場利用規約', privacy: 'プライバシーポリシー' },
    official: '',
  },
};

export default ja;
