// 提携店舗ご利用ガイド (partner portal). The guide explains procedures only; rights and duties are in the
// 約款, which wins if the two differ (約款 第3条). Do not put a fee or a duty here that the 約款 lacks.
// Exception (owner, 2026-11-30): section 3 gives Amano's repair steps and fees as the owner dictated them. Whether
// Amano's answer sheet (2026-12-04): repair 12,400円 and cancel 8,000円 are before tax; shown with tax (10%).
const ja = {
  nav: 'ご利用ガイド',
  title: 'ご利用ガイド',
  intro:
    '手続のご案内です。権利及び義務は「提携店舗利用契約約款」に定め、内容が異なる場合は約款が優先します。',
  sections: [
    {
      h: '1. お申込みから利用開始まで',
      ordered: true,
      items: [
        '申請中：当社が審査しています。',
        '承認済み：提携店舗IDを発行し、ポータルを有効にしました。ご連絡先とQR割引発券機の設定をアマノ株式会社へメールで送ります。',
        '注文書：アマノ株式会社から振込先入りの注文書が届きます。押印して返送し、代金をアマノ株式会社へ直接お支払いください。',
        'QR割引発券機の到着：設定済みですぐ使えます。送料がかかる場合は、貴店とアマノ株式会社でお決めください。ロール紙は到着前でもアマノ株式会社のオンラインショップで購入できます。',
        '利用中：割引認証を開始できます。認証料金はこの日から発生します。',
      ],
    },
    {
      h: '2. QR割引発券機',
      // Amano shop links for the paper rolls, with prices (owner, 2026-12-10); plain link text, one line per set,
      // price in the link (owner, 2026-12-13: the photo rows are on the dashboard card ロール紙のご注文)
      shop: (name, price) => `SP-7 ${name}（${price}・税込）をショップで見る`,
      items: [
        '受け取り：7日以内に外観と動作をご確認ください。異常や配送中の破損は、アマノ株式会社へご連絡ください。',
        '消耗品：ロール紙などは、アマノ株式会社のオンラインショップ等で直接ご購入ください。',
        '故障・修理：「3. 故障・修理」をご覧ください。',
        '移設：移設後、「店舗情報」から所在地の変更をお申し込みください。移設先で修理を受けられるかは製造元にご確認ください。',
        '紛失・盗難：すぐに当社へお電話ください。そのQR割引発券機の認証設定を無効にします。',
      ],
    },
    {
      h: '3. 故障・修理',
      ordered: true,
      items: [
        'AMSお客様さぽーとセンター（フリーダイヤル 0120-951-365・事業地番号 04672）へご連絡ください。同センターがアマノ株式会社と当社に連絡します。',
        'アマノ株式会社から修理注文書が届きます。押印すると、基本料金13,640円（税込）と修理費用のお支払いに同意したことになります。',
        'QR割引発券機と押印した修理注文書を、アマノ株式会社へお送りください。',
        'アマノ株式会社が点検し、修理費用の見積りを送って、修理するかを確認します。',
        '修理する場合は基本料金13,640円（税込）と修理費用、取りやめる場合はキャンセル料8,800円（税込）がかかります。',
        '修理中は当社の貸出機をお貸しします。貸出機の認証分は貴店の請求書に加えます。',
        '修理後、アマノ株式会社がQR割引発券機を返送します。返送はアマノ株式会社から当社へ、または到着時に貴店からAMSお客様さぽーとセンター経由で当社へ伝わります。',
        '当社が貸出機を引き取り、請求は通常に戻ります。',
      ],
    },
    {
      h: '4. 駐車割引の変更',
      ordered: true,
      items: [
        '「QR割引発券機」の「設定を変更する」からお申し込みください（QR割引発券機1台につき2種類まで）。',
        'アマノ株式会社の技術者が店舗に伺う場合（認証額の変更ほか現地での技術対応すべて）、1回33,000円（税込）をアマノ株式会社が貴店へ直接請求します。QR割引発券機をアマノ株式会社へ送る場合はかかりません。',
        '当社が製造元に設定変更を依頼します。',
        '完了日をお知らせします。それまでは変更前の割引が適用されます。',
      ],
    },
    {
      h: '5. 請求とお支払い',
      items: [
        '月末締め。前月分の請求書を第5営業日までにポータルに公開し、メールでお知らせします。',
        '支払期限：請求書に記載の日。',
        '銀行振込：振込名義の先頭に提携店舗IDを（例：P001 ヤツカショウテン）。振込手数料は貴店負担です。',
        '過去の請求書・領収書は「請求書・お支払い」からPDFで取得できます。',
        '期限を過ぎると、翌日と7日後にメールでお知らせします。',
      ],
    },
    {
      h: '6. 店舗情報の掲載',
      items: [
        '掲載への同意（ホームページ・掲示物）は「店舗情報」でいつでも変更できます。',
        '掲示前にデザイン案をメールでお送りし、ご意見を伺います。',
      ],
    },
  ],
  contact: 'お問い合わせ：株式会社鈴江　TEL 048-924-2401',
  report: {
    title: '修理・交換の報告',
    text: '製造元による修理又は交換を受けたら、こちらからお知らせください。',
    machine: 'QR割引発券機',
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
    'Procedures only. Rights and duties are in the Partner terms and conditions, which prevail if the two differ.',
  sections: [
    {
      h: '1. From application to start',
      ordered: true,
      items: [
        'Applied: we are reviewing your application.',
        'Approved: we issued your partner ID and activated the portal. We email your contacts and machine settings to Amano Corporation.',
        'Order form: Amano Corporation sends an order form with its bank details. Stamp it, return it and pay Amano Corporation directly.',
        'Machine arrives: set up and ready to use. Delivery fees, if any, are agreed between your shop and Amano Corporation. Paper rolls can be bought in advance from Amano Corporation’s online shop.',
        'In use: you can start validating. Validation fees are charged from this day.',
      ],
    },
    {
      h: '2. QR discount ticket machine',
      // Amano shop links for the paper rolls, with prices (owner, 2026-12-10); plain link text (owner, 2026-12-13)
      shop: (name, price) => `View the SP-7 ${name.toLowerCase()} (${price}, tax incl.) in the shop`,
      items: [
        'On delivery: check its look and operation within 7 days. Report faults or transit damage to Amano Corporation.',
        'Supplies: buy paper rolls etc. directly from Amano Corporation, e.g. its online shop.',
        'Faults and repairs: see “3. Faults and repairs”.',
        'Moving: after the move, request the address change under “Store information”. Ask the maker whether repairs are available at the new location.',
        'Loss or theft: phone us at once. We disable that machine’s validation settings.',
      ],
    },
    {
      h: '3. Faults and repairs',
      ordered: true,
      items: [
        'Report it to the AMS Customer Support Center (toll-free 0120-951-365, site number 04672). The center informs Amano Corporation and us.',
        'Amano Corporation sends a repair order. Stamping it means you agree to pay the basic fee of ¥13,640 (tax incl.) plus the repair fee.',
        'Send the machine and the stamped repair order to Amano Corporation.',
        'Amano Corporation checks it, sends an estimate and asks whether to go ahead.',
        'Repair: basic fee ¥13,640 (tax incl.) plus the repair fee. Cancel: ¥8,800 (tax incl.).',
        'During the repair we lend you a machine. Its validations are added to your invoice.',
        'Amano Corporation returns the repaired machine. We hear of it from Amano Corporation, or from you via the AMS Customer Support Center when it arrives.',
        'We collect the loaner and your invoice returns to normal.',
      ],
    },
    {
      h: '4. Changing your discounts',
      ordered: true,
      items: [
        'Apply with “Change the settings” on the “QR machines” page (up to two values per machine).',
        'Each Amano technician visit to your shop (value change or any other on-site technical help) costs ¥33,000 incl. tax, billed by Amano directly to you. No fee if you send the machine to Amano.',
        'We ask the maker to change the settings.',
        'We tell you the completion date. Until then your previous discounts apply.',
      ],
    },
    {
      h: '5. Invoices and payment',
      items: [
        'Closed at month end. The previous month’s invoice is in the portal by the 5th working day; we notify you by email.',
        'Due date: as printed on the invoice.',
        'Bank transfer: start the payer name with your partner ID (e.g. P001 YATSUKA SHOTEN). You pay the transfer fee.',
        'Past invoices and receipts: PDFs under “Invoices & payments”.',
        'Late payment: email reminders the day after the due date and 7 days later.',
      ],
    },
    {
      h: '6. Listing your store',
      items: [
        'Change your listing consents (website, notice board) any time under “Store information”.',
        'We email you the design before a poster goes up.',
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
  intro: '仅为手续说明。权利与义务以《合作店铺使用合同条款》为准，内容不一致时以条款为准。',
  sections: [
    {
      h: '1. 从申请到开始使用',
      ordered: true,
      items: [
        '申请中：本公司正在审核。',
        '已批准：已发放合作店铺ID并启用门户。我们会将贵店联系方式和二维码优惠发券机设置通过邮件发送给 Amano 株式会社。',
        '订购单：Amano 株式会社寄来写有汇款账户的订购单。盖章寄回，并直接向 Amano 株式会社付款。',
        '二维码优惠发券机送达：已设置好，可立即使用。如需运费，由贵店与 Amano 株式会社协商。纸卷可提前在 Amano 株式会社网上商店购买。',
        '使用中：可以开始优惠验证，验证费用自当日起计算。',
      ],
    },
    {
      h: '2. 二维码优惠发券机',
      // Amano shop links for the paper rolls, with prices (owner, 2026-12-10); plain link text (owner, 2026-12-13)
      shop: (name, price) => `在商店查看 SP-7 ${name}（${price}・含税）`,
      items: [
        '收货：请在7天内检查外观和运行。异常或运输损坏请联系 Amano 株式会社。',
        '耗材：纸卷等请直接在 Amano 株式会社网上商店等购买。',
        '故障・维修：见“3. 故障・维修”。',
        '移设：移设后请在“店铺信息”中申请变更地址。新地点能否维修，请向制造商确认。',
        '丢失・被盗：请立即致电本公司。我们将停用该二维码优惠发券机的验证设置。',
      ],
    },
    {
      h: '3. 故障・维修',
      ordered: true,
      items: [
        '请联系AMS客户支持中心（免费电话 0120-951-365，场地编号 04672）。该中心会通知 Amano 株式会社和本公司。',
        'Amano 株式会社寄来维修订购单。盖章即表示同意支付基本费13,640日元（含税）和维修费。',
        '将二维码优惠发券机和盖章的维修订购单寄给 Amano 株式会社。',
        'Amano 株式会社检查后寄来报价，并确认是否维修。',
        '维修：基本费13,640日元（含税）加维修费。取消：8,800日元（含税）。',
        '维修期间，本公司出借二维码优惠发券机。借用机的验证计入贵店账单。',
        '维修后，Amano 株式会社将二维码优惠发券机寄回。本公司由 Amano 株式会社告知，或在送达时由贵店经AMS客户支持中心告知。',
        '本公司收回借用机，账单恢复正常计算。',
      ],
    },
    {
      h: '4. 更改停车优惠',
      ordered: true,
      items: [
        '请在“二维码优惠发券机”页面通过“更改设置”申请（每台二维码优惠发券机最多2种）。',
        'Amano 株式会社技术人员上门（更改验证金额或其他现场技术支持）每次33,000日元（含税），由 Amano 株式会社直接向贵店收取。将二维码优惠发券机寄给 Amano 株式会社则不收取。',
        '本公司委托制造商更改设置。',
        '我们会告知完成日期。完成前适用原优惠。',
      ],
    },
    {
      h: '5. 账单与付款',
      items: [
        '月末结算。上月账单于第5个工作日前在门户发布，并通过邮件通知。',
        '付款期限：以账单所载日期为准。',
        '银行转账：汇款人名称开头请填写合作店铺ID（例：P001 ヤツカショウテン）。手续费由贵店承担。',
        '以往账单和收据可在“账单与付款”下载PDF。',
        '逾期时，于次日和7天后发送邮件提醒。',
      ],
    },
    {
      h: '6. 店铺信息的刊登',
      items: [
        '刊登同意（网站・告示）可随时在“店铺信息”中更改。',
        '张贴前，我们会通过邮件发送设计稿并征求意见。',
      ],
    },
  ],
  contact: '咨询：株式会社铃江　TEL 048-924-2401',
  report: {
    title: '维修・更换报告',
    text: '二维码优惠发券机经制造商维修或更换后，请在此告知。',
    machine: '二维码优惠发券机',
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
