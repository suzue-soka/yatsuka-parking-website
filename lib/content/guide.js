// 提携店舗ご利用ガイド (partner portal). The guide explains procedures only; rights and duties are in the
// 約款, which wins if the two differ (約款 第3条). Do not put a fee or a duty here that the 約款 lacks.
// Exception (owner, 2026-11-30): section 3 gives Amano's repair steps and fees as the owner dictated them. Whether
// 12,400円 and 8,000円 include tax is not confirmed, so no 税込/税別 is written.
const ja = {
  nav: 'ご利用ガイド',
  title: 'ご利用ガイド',
  intro:
    '提携店舗制度の手続をご案内します。本ガイドは手続の説明であり、権利及び義務は「提携店舗利用契約約款」に定めます。内容が異なる場合は約款が優先します。',
  sections: [
    {
      h: '1. お申込みから利用開始まで',
      ordered: true,
      items: [
        '申請中：お申込みを受け付け、当社が審査しています。',
        '承認済み：提携店舗IDを発行し、ポータルのアカウントを有効にしました。貴店のご連絡先と認証機の設定内容を、アマノ株式会社へ電子メールでお送りします。',
        '注文書：アマノ株式会社から、振込先を記載した注文書が届きます。押印してアマノ株式会社へご返送のうえ、代金をアマノ株式会社へ直接お支払いください。',
        '認証機の到着：アマノ株式会社が、設定済みですぐに使える認証機をお届けします。送料がかかる場合は、貴店とアマノ株式会社の間でお決めいただきます。届くまでの間に、アマノ株式会社のオンラインショップでロール紙をご購入いただけます。',
        '利用中：割引認証を開始できます。認証料金はこの日から発生します。',
      ],
    },
    {
      h: '2. 認証機',
      items: [
        '受け取り：届いたら7日以内に外観と動作をご確認ください。異常があればアマノ株式会社にご連絡ください。配送中の破損などの請求も、アマノ株式会社へお願いします。',
        '消耗品：ロール紙などは、製造元（アマノ株式会社）のオンラインショップ等で直接ご購入ください。',
        '故障・修理：次の「3. 故障・修理」の手順でお進めください。',
        '設置場所を移すとき：移設後、「店舗情報」から新しい所在地の変更をお申し込みください。移設先で製造元の修理を受けられるかは、製造元にご確認ください。',
        '紛失・盗難：すぐに当社にお電話ください。不正使用を防ぐため、当該認証機の認証設定を無効化します。',
      ],
    },
    {
      h: '3. 故障・修理',
      ordered: true,
      items: [
        '認証機が故障したら、AMSお客様さぽーとセンター（フリーダイヤル 0120-951-365・事業地番号 04672）へご連絡ください。',
        'AMSお客様さぽーとセンターが、アマノ株式会社と当社に連絡します。',
        'アマノ株式会社から貴店へ修理注文書が届きます。修理注文書に押印すると、基本料金12,400円と修理費用のお支払いに同意したことになります。',
        '認証機と押印した修理注文書を、アマノ株式会社へお送りください。',
        'アマノ株式会社が認証機を点検し、修理費用の総額の見積りを貴店へお送りして、修理するかどうかを確認します。',
        '修理を依頼する場合は、基本料金12,400円と修理費用をお支払いいただきます。取りやめる場合は、キャンセル料8,000円がかかります。',
        '修理の間は、当社が貸出用の認証機をお貸しします。貸出機は2台あり、割引額と店舗IDをあらかじめ設定しています（店舗ID 100：ボタン1 400円、ボタン2 800円／店舗ID 101：ボタン1 1,200円、ボタン2 2,400円）。貸出機で認証した分は、貴店の請求書に加えます。',
        '修理が終わると、アマノ株式会社が認証機を貴店へ返送します。返送の際にアマノ株式会社が当社に連絡するか、認証機が届いたときに貴店からAMSお客様さぽーとセンターへご連絡いただき、同センターが当社に連絡します。',
        '当社が貸出機を引き取りに伺い、請求は通常の計算に戻ります。',
      ],
    },
    {
      h: '4. 駐車割引の変更',
      ordered: true,
      items: [
        '適用を始めたい日の1か月前までに、「お問い合わせ」からお申し込みください（認証機1台につき2種類まで）。',
        'アマノ株式会社の技術者が店舗に伺う場合（認証額の変更のほか、現地での技術対応すべて）は、1回につき出張料33,000円（税込）がかかり、アマノ株式会社から貴店へ直接請求されます。認証機をアマノ株式会社へお送りいただく場合は、出張料はかかりません。',
        '当社が製造元に設定変更を依頼します。',
        '変更が完了したら、完了日をお知らせします。完了までは変更前の駐車割引が適用されます。',
      ],
    },
    {
      h: '5. 請求とお支払い',
      items: [
        '毎月の流れ：月末で締め、前月分の請求書を毎月第5営業日までにポータルに公開し、電子メールでお知らせします。',
        '支払期限：請求書に記載した日です。',
        '銀行振込：振込名義の先頭に提携店舗IDをご記入ください（例：P001 ヤツカショウテン）。振込手数料はご負担ください。',
        '書類：過去の請求書と領収書は、ダッシュボードからPDFで取得できます。',
        '期限を過ぎた場合：期限の翌日と7日後に電子メールでお知らせします。',
      ],
    },
    {
      h: '6. 店舗情報の掲載',
      items: [
        '掲載への同意（ホームページ・掲示物）は「店舗情報」でいつでも変更できます。',
        '掲示する前に、デザイン案を電子メールでお送りし、ご意見を伺います。',
      ],
    },
  ],
  contact: 'お問い合わせ：株式会社鈴江　TEL 048-924-2401',
  report: {
    title: '修理・交換の報告',
    text: '製造元による修理又は交換を受けたら、こちらからお知らせください。',
    machine: '認証機',
    kind: '内容',
    kinds: { repair: '修理', replacement: '交換' },
    date: '修理・交換を受けた日',
    newSerial: '新しい製造番号（交換の場合・任意）',
    note: '備考（任意）',
    send: '報告する',
    sent: '報告を受け付けました。当社が製造元に認証設定の確認を依頼します。',
    list: '報告の履歴',
    none: '報告はまだありません。',
    st: { open: '設定確認中', confirmed: '設定確認済み' },
    reply: '当社からのお知らせ：',
    noMachines: '発送済みの認証機がある場合に報告できます。',
    serial: '新しい製造番号',
  },
  admin: {
    title: '修理・交換の報告',
    count: '修理・交換の報告',
    hint: '製造元（アマノ）に認証設定を確認してから、確認済みにしてください。',
    amsLine: 'AMSさぽーとセンター（業務連絡専用・オーナー用）：0120-935-624　／　駐車場利用者用：0120-951-365（事業地番号 04672）',
    note: '提携店舗へのお知らせ（任意）',
    confirm: '設定確認済みにする',
    confirmMsg: '製造元に認証設定を確認しましたか？',
  },
};

const en = {
  nav: 'Guide',
  title: 'User guide',
  intro:
    'How the partner program works day to day. This guide explains procedures only; rights and duties are set out in the Partner terms and conditions, which take priority if the two differ.',
  sections: [
    {
      h: '1. From application to start',
      ordered: true,
      items: [
        'Applied: we have received your application and are reviewing it.',
        'Approved: we issued your partner ID and activated your portal account. We email your contact details and machine settings to Amano Corporation.',
        'Order form: Amano Corporation sends you the order form with its bank account details. Stamp it, send it back to Amano Corporation and pay Amano Corporation directly.',
        'Machine arrives: Amano Corporation delivers the machine set up and ready to use. Delivery fees, if any, are agreed between your shop and Amano Corporation. While you wait, you can buy paper rolls from Amano Corporation’s online shop.',
        'In use: you can start validating. Validation fees are charged from this day.',
      ],
    },
    {
      h: '2. Validation machine',
      items: [
        'On delivery: check the look and operation within 7 days. If anything is wrong, contact Amano Corporation. Claims for damage in transit also go to Amano Corporation.',
        'Supplies: buy paper rolls and other supplies directly from the maker (Amano Corporation), for example in its online shop.',
        'Faults and repairs: follow the steps in “3. Faults and repairs” below.',
        'Moving the machine: after the move, request the address change under “Store information”. Please check with the maker whether repairs are available at the new location.',
        'Loss or theft: phone us at once. We cancel that machine’s validation settings to prevent misuse.',
      ],
    },
    {
      h: '3. Faults and repairs',
      ordered: true,
      items: [
        'If the machine breaks down, report it to the AMS Customer Support Center (toll-free 0120-951-365, site number 04672).',
        'The AMS Customer Support Center reports it to Amano Corporation and to us.',
        'Amano Corporation sends your shop a repair order. By stamping it, you agree to pay the basic fee of ¥12,400 plus the repair fee.',
        'Send the machine and the stamped repair order to Amano Corporation.',
        'Amano Corporation checks the machine, sends you an estimate of the total repair fee and confirms with you whether to go ahead.',
        'If you go ahead, you pay the basic fee of ¥12,400 plus the repair fee. If you cancel, the cancellation fee is ¥8,000.',
        'During the repair we lend you a machine. We have two loaner machines with discount values and store IDs already set (store ID 100: button 1 ¥400, button 2 ¥800; store ID 101: button 1 ¥1,200, button 2 ¥2,400). Validations made with the loaner are added to your shop’s invoice.',
        'When the repair is finished, Amano Corporation sends the machine back to your shop. Either Amano Corporation tells us when it sends the machine, or you tell the AMS Customer Support Center when it arrives and the center tells us.',
        'We come to collect the loaner machine, and your invoice returns to the normal calculation.',
      ],
    },
    {
      h: '4. Changing your discounts',
      ordered: true,
      items: [
        'Apply through “Inquiries” at least one month before the date you want the change (up to two values per machine).',
        'Each visit by an Amano technician to your shop (to change a validation value or for any other on-site technical help) costs ¥33,000 including tax, billed by Amano directly to your shop. If you send the machine to Amano, there is no visit fee.',
        'We ask the maker to change the settings.',
        'We tell you the completion date. Until then your previous discounts apply.',
      ],
    },
    {
      h: '5. Invoices and payment',
      items: [
        'Each month: usage is closed at month end, and the invoice for the previous month is published in the portal by the 5th working day. We notify you by email.',
        'Due date: the date printed on the invoice.',
        'Bank transfer: put your partner ID at the start of the payer name (e.g. P001 YATSUKA SHOTEN). You pay the transfer fee.',
        'Documents: past invoices and receipts can be downloaded as PDFs from the dashboard.',
        'If payment is late: we email a reminder the day after the due date and again 7 days after.',
      ],
    },
    {
      h: '6. Listing your store',
      items: [
        'You can change your listing consents (website, notice board) at any time under “Store information”.',
        'Before a poster goes up, we email you the design and ask for your comments.',
      ],
    },
  ],
  contact: 'Contact: Suzue Co., Ltd. +81-48-924-2401',
  report: {
    title: 'Report a repair or replacement',
    text: 'After the maker repairs or replaces a machine, tell us here.',
    machine: 'Machine',
    kind: 'Type',
    kinds: { repair: 'Repair', replacement: 'Replacement' },
    date: 'Date of the repair or replacement',
    newSerial: 'New serial number (replacement, optional)',
    note: 'Note (optional)',
    send: 'Send report',
    sent: 'Report received. We will ask the maker to confirm the validation settings.',
    list: 'Your reports',
    none: 'No reports yet.',
    st: { open: 'Checking settings', confirmed: 'Settings confirmed' },
    reply: 'Message from us: ',
    noMachines: 'You can send a report once a machine has been shipped to you.',
    serial: 'New serial number',
  },
  admin: {
    title: 'Repair and replacement reports',
    count: 'Repair / replacement reports',
    hint: 'Confirm the validation settings with the maker (Amano) first, then mark the report as confirmed.',
    amsLine: 'AMS Support Center (business line, for the owner): 0120-935-624 / For parking customers: 0120-951-365 (site number 04672)',
    note: 'Message to the partner (optional)',
    confirm: 'Mark settings confirmed',
    confirmMsg: 'Have you confirmed the validation settings with the maker?',
  },
};

const zh = {
  nav: '使用指南',
  title: '使用指南',
  intro: '介绍合作店铺制度的各项手续。本指南仅为手续说明，权利与义务以《合作店铺使用合同条款》为准；内容不一致时以条款为准。',
  sections: [
    {
      h: '1. 从申请到开始使用',
      ordered: true,
      items: [
        '申请中：已受理申请，本公司正在审核。',
        '已批准：已发放合作店铺ID，并启用门户账户。我们会将贵店的联系方式和验证机的设定内容通过电子邮件发送给 Amano 株式会社。',
        '订购单：Amano 株式会社会把写有汇款账户的订购单寄给贵店。请盖章后寄回 Amano 株式会社，并将费用直接支付给 Amano 株式会社。',
        '验证机送达：Amano 株式会社将设置完成、可立即使用的验证机送到贵店。如需运费，由贵店与 Amano 株式会社协商决定。等待期间，可在 Amano 株式会社的网上商店购买纸卷。',
        '使用中：可以开始优惠验证，验证费用自当日起计算。',
      ],
    },
    {
      h: '2. 验证机',
      items: [
        '收货：请在收到后7日内确认外观和运行情况。如有异常，请联系 Amano 株式会社。运输途中损坏等的索赔，也请向 Amano 株式会社提出。',
        '耗材：纸卷等请直接在制造商（天野株式会社）的网上商店等处购买。',
        '故障・维修：请按下面“3. 故障・维修”的步骤办理。',
        '迁移设置地点时：迁移后请在“店铺信息”中申请变更地址。新地点能否获得制造商维修，请向制造商确认。',
        '遗失・被盗：请立即致电本公司。为防止被盗用，将停用该验证机的验证设置。',
      ],
    },
    {
      h: '3. 故障・维修',
      ordered: true,
      items: [
        '验证机发生故障时，请联系AMS客户支持中心（免费电话 0120-951-365，场地编号 04672）。',
        'AMS客户支持中心会联系 Amano 株式会社和本公司。',
        'Amano 株式会社会把维修订购单寄给贵店。在维修订购单上盖章，即表示同意支付基本费用12,400日元和维修费用。',
        '请将验证机和盖章后的维修订购单寄给 Amano 株式会社。',
        'Amano 株式会社检查验证机后，会把维修费用总额的估价寄给贵店，并确认是否维修。',
        '决定维修时，需支付基本费用12,400日元和维修费用。决定取消时，需支付取消费8,000日元。',
        '维修期间，本公司会借给贵店一台验证机。借用机共有2台，已预先设定优惠金额和店铺ID（店铺ID 100：按钮1 400日元，按钮2 800日元／店铺ID 101：按钮1 1,200日元，按钮2 2,400日元）。使用借用机验证的部分，会计入贵店的账单。',
        '维修完成后，Amano 株式会社会把验证机寄回贵店。寄回时由 Amano 株式会社联系本公司，或在验证机送达时由贵店联系AMS客户支持中心，再由该中心联系本公司。',
        '本公司上门取回借用机，账单恢复为通常的计算方式。',
      ],
    },
    {
      h: '4. 变更停车优惠',
      ordered: true,
      items: [
        '请在希望开始适用之日的1个月前，通过“咨询”提出申请（每台验证机最多2种）。',
        'Amano株式会社的技术人员到店时（变更验证金额及其他所有现场技术支持），每次需支付上门费33,000日元（含税），由Amano株式会社直接向贵店收取。将验证机寄送至Amano株式会社时，不收取上门费。',
        '本公司请制造商变更设置。',
        '变更完成后通知完成日期。完成之前适用变更前的停车优惠。',
      ],
    },
    {
      h: '5. 账单与付款',
      items: [
        '每月流程：月底结算，上月的账单最迟于每月第5个工作日在门户中发布，并通过电子邮件通知。',
        '付款期限：账单上记载的日期。',
        '银行转账：请在汇款人名称开头填写合作店铺ID（例：P001 ヤツカショウテン）。转账手续费由贵店承担。',
        '文件：以往的账单和收据可在概览页面下载PDF。',
        '逾期时：将在期限次日和7日后通过电子邮件提醒。',
      ],
    },
    {
      h: '6. 店铺信息的刊登',
      items: [
        '刊登同意（网站・告示牌）可随时在“店铺信息”中变更。',
        '张贴之前，将通过电子邮件发送设计稿并征求意见。',
      ],
    },
  ],
  contact: '咨询：株式会社铃江　TEL 048-924-2401',
  report: {
    title: '维修・更换报告',
    text: '验证机经制造商维修或更换后，请在此告知。',
    machine: '验证机',
    kind: '内容',
    kinds: { repair: '维修', replacement: '更换' },
    date: '维修・更换日期',
    newSerial: '新的制造编号（更换时・选填）',
    note: '备注（选填）',
    send: '提交报告',
    sent: '已受理报告。本公司将请制造商确认验证设置。',
    list: '报告记录',
    none: '尚无报告。',
    st: { open: '设置确认中', confirmed: '设置已确认' },
    reply: '本公司通知：',
    noMachines: '有已发货的验证机时方可报告。',
    serial: '新的制造编号',
  },
  admin: {
    title: '维修・更换报告',
    count: '维修・更换报告',
    hint: '请先向制造商（天野）确认验证设置，再标记为已确认。',
    amsLine: 'AMS支持中心（业务联络专用・业主用）：0120-935-624　／　停车场用户用：0120-951-365（场地编号 04672）',
    note: '给合作店铺的通知（选填）',
    confirm: '标记为设置已确认',
    confirmMsg: '已向制造商确认验证设置了吗？',
  },
};

const ALL = { ja, en, zh };
export const guideText = (lang) => ALL[lang] || ja;
