// プライバシーポリシー. Source: 「プライバシーポリシー（草案）」 in the pack reviewed by the lawyer
// (弁護士確認書類一式_20261130版.pdf, pp. 13-16); owner 2026-12-07: "reviewed by our lawyer, and no changes
// are necessary". Changes made for the site, all from the owner's answers of 2026-12-07: drafting notes
// ([法務確認], [要確認], draft header) not published; retention periods 1 year / 3 months / 7 years / 1 year;
// plate records kept for the period Amano Corporation sets (Amano has not answered yet); phone hours
// 平日 10:00〜17:00; email info@suzue-soka.co.jp (owner 2026-12-08: company address replaces the Gmail one); 制定日 2026年12月8日; 認証機 -> QR割引発券機.
// Japanese is the official text; English and Chinese are reference translations (section 7).
// The camera request lines (from /privacy before, 利用規約 Art. 15) close section 3; their retention
// sentences were dropped there because section 3 states them.
// Section blocks: { h3 } sub-heading, { p } paragraph, { ul } list, { dl } plain lines, { table: { head, rows } }.

const ja = {
  facility: '谷塚駅東口共同駐車場・株式会社鈴江',
  title: 'プライバシーポリシー',
  intro:
    '株式会社鈴江は、谷塚駅東口共同駐車場のウェブサイト及び提携店舗専用ページ並びに駐車場の運営に伴い取得する個人情報を、個人情報の保護に関する法律及び関係法令に従い、以下のとおり取り扱います。',
  sections: [
    {
      h: '1. 基本方針・事業者情報',
      blocks: [
        { dl: ['事業者名：株式会社鈴江', '所在地：埼玉県草加市瀬崎1-7-20', '代表者：代表取締役 晝間 紀子', '個人情報の取扱いに関する窓口：第7項のとおり'] },
        { p: '当社は、利用目的をできる限り特定し、その範囲内でのみ個人情報を取得・利用します。' },
        {
          p: '2027年2月2日から、本駐車場は車番認証（チケットレス）方式となり、入出庫時に車両のナンバープレートを撮影・記録します（第3項）。月極契約（Park Direct：株式会社ニーリー）における個人情報は、同社のプライバシーポリシーに従って取り扱われます。',
        },
      ],
    },
    {
      h: '2. 取得する情報と利用目的',
      blocks: [
        {
          table: {
            head: ['対象', '取得する情報', '利用目的'],
            rows: [
              ['ウェブサイトの利用者', 'アクセス日時、IPアドレス、ブラウザの種類、Cookie等の識別子、お問い合わせの内容と連絡先', 'サイトの運営・改善、不正アクセスの防止、お問い合わせへの回答'],
              ['提携店舗の申込者・担当者', '氏名、役職、メールアドレス、電話番号（携帯電話を含む）、代表者名、本人確認書類、登記事項証明書、開業届の控え、確定申告書の第一表又は営業許可証', '申込みの審査、本人確認、契約の履行、連絡'],
              ['提携店舗アカウント', 'ログインID、パスワード（暗号化して保存）、二段階認証の情報、ログイン履歴、操作履歴', '本人認証、不正利用の防止、セキュリティの確保'],
              ['請求・支払い', '請求先情報、支払履歴、振込名義（お支払いは銀行振込のみで、クレジットカード情報は取得しません）', '請求書の発行、入金の確認、未払いの対応'],
              ['割引認証の記録', '提携店舗ID、入庫日時、精算日時、割引額', '認証料金の算定、請求、監査、不正防止、統計'],
              ['店舗情報（任意）', '店舗名、ロゴ、営業時間、定休日、ホームページのアドレス及びQRコード、駐車サービス内容（営業時間は駐車割引の設定のため必須）', '駐車割引の上限額の算定、同意を得た範囲でのホームページ及び駐車場内の掲示物への掲載'],
            ],
          },
        },
        { p: '当社は、上記の目的のほか、本制度に関する重要なお知らせの送付に個人情報を利用します。目的を変更する場合は、法令に従い公表又は通知します。' },
      ],
    },
    {
      h: '3. 車両番号（ナンバープレート）の記録',
      blocks: [
        { p: '2027年2月2日から、本駐車場では入口及び出口に設置したカメラで車両のナンバープレートを撮影し、車両番号を読み取ります。駐車券は発行しません。' },
        {
          table: {
            head: ['取得する情報', '利用目的'],
            rows: [
              ['車両番号、ナンバープレートの画像、入庫日時、出庫日時、入出庫した出入口、精算の記録', '駐車料金の計算と精算、入出庫の管理、提携店舗の割引認証の適用、満車の管理、不正利用の防止、事故及びトラブルの際の確認'],
              ['月極契約車両の車両番号（Park Directから通知される契約情報）', '月極契約車両の登録、入出庫の許可及び登録の抹消'],
            ],
          },
        },
        { p: '記録は、アマノ株式会社の駐車場管理システム（クラウドサービス）に保存され、アマノマネジメントサービス株式会社が本駐車場の管理業務のために取り扱います。保存期間は、アマノ株式会社の定めによります。' },
        { p: '車両番号は、他の情報と照合することにより特定の個人を識別できる場合は、個人情報として取り扱います。' },
        {
          p: '車番チケットレスシステムで撮影された画像は、同システムを提供するアマノ株式会社が、サービスの機能向上のために利用することがあります。建物内の防犯カメラの映像は、犯罪の予防及び安全の確保、事故・盗難等の事実確認並びに設備の保全のために利用し、入口及び出口は10日間、その他の各階は30日間保存した後、自動的に消去します。映像を閲覧できるのは当社の管理担当者及び警備委託先（ALSOK）の警備員に限られ、法令に基づく場合等を除き第三者に提供しません。',
        },
        { h3: '防犯カメラ' },
        { p: '利用者からの映像の閲覧・提供のご依頼には応じられません。場内で被害に遭われた場合は警察に届け出てください。当社は警察からの要請に応じて映像を提供します（駐車場利用規約 第15条）。' },
      ],
    },
    {
      h: '4. 第三者提供・委託・外部サービス',
      blocks: [
        { p: '当社は、法令に基づく場合を除き、本人の同意なく個人情報を第三者に提供しません。業務の一部を次の事業者に委託し、必要な範囲で情報を共有する場合は、委託先を適切に監督します。' },
        {
          ul: [
            'サーバー・クラウド事業者：Vercel Inc.（米国。ウェブサイトの配信）、Supabase Inc.（米国。データベース及びファイルの保管、保管場所は東京リージョン）',
            '電子メールの送信：Google LLC（米国。Gmailによる通知メールの送信）',
            'アマノ株式会社：QR割引発券機の販売及び設定（注文に必要な提携店舗の情報を提供します）、駐車場管理システム（車番認証を含みます）の提供',
            'アマノマネジメントサービス株式会社：本駐車場の管理業務',
          ],
        },
        { p: '本サイトには、Googleマップ等の外部サービスの埋め込みや、Park Directその他の外部サイトへのリンクがあります。これらのサービスでの情報の取扱いは、各事業者の方針に従います。' },
        { p: '当社は、提携店舗情報の公開に同意を得た場合に限り、その内容を一般に公開します。公開には担当者の個人情報を含めません。' },
      ],
    },
    {
      h: '5. 安全管理措置・保存期間',
      blocks: [
        { p: '当社は、個人情報の漏えい、滅失又は毀損を防ぐため、次の措置を講じます。' },
        {
          ul: [
            '通信の暗号化（TLS）、パスワードのハッシュ化、二段階認証',
            '管理画面へのアクセス制限と操作ログの記録',
            '提携店舗ごとのアクセス分離（各店舗は自店舗の情報のみ閲覧可能）',
            '本人確認書類等の暗号化保管と、必要な担当者に限った閲覧',
            '従業者への教育及び委託先の監督',
          ],
        },
        { p: '保存期間は次のとおりとし、期間を過ぎた情報は速やかに削除します。' },
        {
          ul: [
            '本人確認書類等：審査完了後1年（却下の場合は3か月）',
            '却下した申込みの店舗名・法人番号等・却下日・却下理由：却下から3年',
            '請求書・支払い・割引認証の記録：法令で定める期間（7年）',
            '提携店舗情報の掲載：同意の撤回又は契約終了後1か月以内に削除',
            'アクセスログ：1年',
            '車両番号及び入出庫の記録：アマノ株式会社の定める期間',
          ],
        },
      ],
    },
    {
      h: '6. Cookie・アクセス解析',
      blocks: [
        {
          p: '本サイトは、ログイン状態の維持、言語設定の保存のためにCookieを使用します。また、サイトの改善のため、Vercel Inc.のアクセス解析ツール（Vercel Web Analytics）により、閲覧されたページ、参照元、国・地域、端末・OS・ブラウザの種類を集計しています。このツールはCookieを使用せず、個人を特定する情報を収集しません。ブラウザの設定でCookieを無効にできますが、提携店舗専用ページにログインできなくなる場合があります。',
        },
      ],
    },
    {
      h: '7. 開示等の請求・お問い合わせ・改定',
      blocks: [
        { p: '本人は、当社が保有する自己の個人情報について、利用目的の通知、開示、訂正・追加・削除、利用停止及び第三者提供の停止を請求できます。当社は本人確認のうえ、法令に従い遅滞なく対応します。' },
        { h3: 'お問い合わせ窓口' },
        { dl: ['株式会社鈴江 個人情報お問い合わせ窓口', '埼玉県草加市瀬崎1-7-20', 'TEL：048-924-2401（受付 平日 10:00〜17:00）', 'E-mail：info@suzue-soka.co.jp'] },
        { p: '当社は、法令の改正その他必要に応じて本ポリシーを改定し、本サイトで公表します。本ポリシーは日本語版を正文とし、英語版及び中国語（簡体字）版は参考訳とします。' },
      ],
    },
  ],
  enacted: '制定日：2026年12月8日',
};

const en = {
  facility: 'Yatsuka Station East Exit Parking · Suzue Co., Ltd.',
  title: 'Privacy policy',
  langNote: 'This English version is a reference translation. The Japanese version is the official text.',
  intro:
    'Suzue Co., Ltd. handles the personal information it obtains through the website and partner-only page of Yatsuka Station East Exit Parking and through the operation of the car park as described below, in accordance with the Act on the Protection of Personal Information and related laws.',
  sections: [
    {
      h: '1. Basic policy and business information',
      blocks: [
        { dl: ['Business name: Suzue Co., Ltd.', 'Address: 1-7-20 Sezaki, Soka-shi, Saitama', 'Representative: Noriko Hiruma, Representative Director', 'Contact for personal information: see section 7'] },
        { p: 'We specify the purposes of use as far as possible and obtain and use personal information only within those purposes.' },
        {
          p: 'From 2 February 2027 the car park uses number plate recognition (ticketless): the number plate of each vehicle is photographed and recorded at entry and exit (section 3). Personal information for monthly contracts (Park Direct: Nealle Inc.) is handled under that company\'s privacy policy.',
        },
      ],
    },
    {
      h: '2. Information we obtain and purposes of use',
      blocks: [
        {
          table: {
            head: ['Who', 'Information', 'Purpose'],
            rows: [
              ['Website users', 'Access date and time, IP address, browser type, identifiers such as cookies, content and contact details of inquiries', 'Running and improving the site, preventing unauthorized access, answering inquiries'],
              ['Partner store applicants and contact persons', 'Name, position, email address, phone number (including mobile), name of the representative, identity documents, company registration certificate, copy of the business start notification, first page of the tax return or business permit', 'Reviewing applications, identity verification, performing the contract, contact'],
              ['Partner store accounts', 'Login ID, password (stored encrypted), two-step verification data, login history, operation history', 'Authentication, preventing misuse, security'],
              ['Billing and payment', 'Billing details, payment history, transfer name (payment is by bank transfer only; we do not obtain credit card information)', 'Issuing invoices, confirming payments, handling unpaid amounts'],
              ['Discount validation records', 'Partner store ID, entry date and time, payment date and time, discount amount', 'Calculating validation charges, billing, audit, fraud prevention, statistics'],
              ['Store information (optional)', 'Store name, logo, opening hours, closing days, website address and QR code, parking service details (opening hours are required to set the parking discount)', 'Calculating the discount limit, publication on the website and on notices in the car park to the extent agreed'],
            ],
          },
        },
        { p: 'Besides the purposes above, we use personal information to send important notices about this program. If we change a purpose, we will publish or give notice of it as required by law.' },
      ],
    },
    {
      h: '3. Vehicle number (number plate) records',
      blocks: [
        { p: 'From 2 February 2027, cameras at the entrances and exits photograph each vehicle\'s number plate and read the vehicle number. No parking tickets are issued.' },
        {
          table: {
            head: ['Information', 'Purpose'],
            rows: [
              ['Vehicle number, number plate image, entry date and time, exit date and time, entrance and exit used, payment records', 'Calculating and collecting parking fees, managing entry and exit, applying partner store discounts, managing full occupancy, preventing misuse, checking accidents and trouble'],
              ['Vehicle numbers of monthly contract vehicles (contract information notified by Park Direct)', 'Registering monthly contract vehicles, allowing entry and exit, and removing registrations'],
            ],
          },
        },
        { p: 'The records are stored in Amano Corporation\'s parking management system (a cloud service) and handled by Amano Management Service Co. for managing the car park. The storage period follows Amano Corporation\'s rules.' },
        { p: 'A vehicle number is treated as personal information when it can identify a specific person when checked against other information.' },
        {
          p: 'Images taken by the ticketless plate system may be used by Amano Corporation, which provides the system, to improve its service. Footage from the security cameras in the building is used for crime prevention and safety, for checking the facts of accidents, theft and similar events, and for maintaining the facilities; footage from the entrances and exits is kept for 10 days and from the other floors for 30 days, then deleted automatically. Only our management staff and the guards of our security contractor (ALSOK) can view the footage, and we do not give it to third parties except as required by law.',
        },
        { h3: 'Security cameras' },
        { p: 'We cannot show or give footage to users. If you suffer damage in the car park, please report it to the police; we provide footage when the police request it (Terms of use, Article 15).' },
      ],
    },
    {
      h: '4. Provision to third parties, outsourcing and external services',
      blocks: [
        { p: 'We do not provide personal information to third parties without the person\'s consent, except as required by law. When we outsource part of our work to the businesses below and share information to the extent needed, we supervise them appropriately.' },
        {
          ul: [
            'Server and cloud providers: Vercel Inc. (USA; delivery of the website), Supabase Inc. (USA; database and file storage, stored in the Tokyo region)',
            'Sending email: Google LLC (USA; notification emails sent with Gmail)',
            'Amano Corporation: sale and setup of the QR discount ticket machines (we provide the partner store information needed for the order), provision of the parking management system (including plate recognition)',
            'Amano Management Service Co.: management of the car park',
          ],
        },
        { p: 'This site embeds external services such as Google Maps and links to Park Direct and other external sites. Information on those services is handled under each provider\'s policy.' },
        { p: 'We publish partner store information only when the store has agreed to its publication. Published information does not include the contact person\'s personal information.' },
      ],
    },
    {
      h: '5. Security measures and retention periods',
      blocks: [
        { p: 'To prevent leakage, loss or damage of personal information, we take the following measures.' },
        {
          ul: [
            'Encrypted communication (TLS), password hashing, two-step verification',
            'Restricted access to the admin pages and logging of operations',
            'Access separated by partner store (each store can see only its own information)',
            'Encrypted storage of identity documents, viewed only by the staff who need them',
            'Training of employees and supervision of contractors',
          ],
        },
        { p: 'Retention periods are as follows; information past its period is deleted promptly.' },
        {
          ul: [
            'Identity documents: 1 year after the review is completed (3 months if the application is rejected)',
            'Store name, corporate or registration number, rejection date and reason of a rejected application: 3 years after the rejection',
            'Invoices, payments and discount validation records: the period set by law (7 years)',
            'Published store information: deleted within 1 month after consent is withdrawn or the contract ends',
            'Access logs: 1 year',
            'Vehicle numbers and entry and exit records: the period set by Amano Corporation',
          ],
        },
      ],
    },
    {
      h: '6. Cookies and access analysis',
      blocks: [
        {
          p: 'This site uses cookies to keep you logged in and to remember your language. To improve the site, we also use an access analysis tool from Vercel Inc. (Vercel Web Analytics), which counts the pages viewed, the referring site, the country or region, and the type of device, OS and browser. This tool uses no cookies and collects no information that identifies an individual. You can disable cookies in your browser settings, but you may then be unable to log in to the partner-only page.',
        },
      ],
    },
    {
      h: '7. Requests for disclosure, contact and revisions',
      blocks: [
        { p: 'You may request notification of the purpose of use, disclosure, correction, addition or deletion, suspension of use, and suspension of provision to third parties of your personal information held by us. After verifying your identity, we respond without delay in accordance with the law.' },
        { h3: 'Contact' },
        { dl: ['Suzue Co., Ltd., personal information desk', '1-7-20 Sezaki, Soka-shi, Saitama', 'TEL: +81-48-924-2401 (weekdays 10:00–17:00)', 'Email: info@suzue-soka.co.jp'] },
        { p: 'We revise this policy when laws change or as otherwise needed and publish it on this site. The Japanese version of this policy is the official text; the English and Chinese (Simplified) versions are reference translations.' },
      ],
    },
  ],
  enacted: 'Established: 8 December 2026',
};

const zh = {
  facility: '谷塚站东口共同停车场・株式会社鈴江',
  title: '隐私政策',
  langNote: '本中文版为参考译文，以日文版为正式文本。',
  intro:
    '株式会社鈴江依照《个人信息保护法》及相关法令，按以下方式处理通过谷塚站东口共同停车场网站、合作店铺专用页面以及停车场运营所取得的个人信息。',
  sections: [
    {
      h: '1. 基本方针・经营者信息',
      blocks: [
        { dl: ['经营者名称：株式会社鈴江', '地址：埼玉县草加市濑崎1-7-20', '代表人：代表董事 晝間 紀子', '个人信息处理咨询窗口：见第7项'] },
        { p: '本公司尽可能明确利用目的，仅在该范围内取得和利用个人信息。' },
        {
          p: '自2027年2月2日起，本停车场采用车牌识别（无票）方式，在车辆出入时拍摄并记录车牌（第3项）。月租合同（Park Direct：株式会社Neelie）中的个人信息，按照该公司的隐私政策处理。',
        },
      ],
    },
    {
      h: '2. 取得的信息与利用目的',
      blocks: [
        {
          table: {
            head: ['对象', '取得的信息', '利用目的'],
            rows: [
              ['网站用户', '访问日期时间、IP地址、浏览器类型、Cookie等识别符、咨询内容及联系方式', '网站的运营与改进、防止非法访问、答复咨询'],
              ['合作店铺申请人・负责人', '姓名、职务、电子邮箱、电话号码（含手机）、代表人姓名、身份证明文件、登记事项证明书、开业申报书副本、确定申告书第一表或营业许可证', '审核申请、确认身份、履行合同、联络'],
              ['合作店铺账户', '登录ID、密码（加密保存）、两步验证信息、登录记录、操作记录', '身份认证、防止非法使用、确保安全'],
              ['请款・付款', '请款对象信息、付款记录、汇款户名（仅限银行转账付款，不取得信用卡信息）', '开具请款单、确认到账、处理未付款项'],
              ['优惠认证记录', '合作店铺ID、入场日期时间、结算日期时间、优惠金额', '计算认证费用、请款、审计、防止舞弊、统计'],
              ['店铺信息（任意）', '店铺名称、标志、营业时间、定休日、网站地址及二维码、停车服务内容（为设定停车优惠，营业时间为必填）', '计算停车优惠上限额、在同意范围内刊登于网站及停车场内的告示'],
            ],
          },
        },
        { p: '除上述目的外，本公司还利用个人信息发送有关本制度的重要通知。变更目的时，将依照法令予以公布或通知。' },
      ],
    },
    {
      h: '3. 车辆号码（车牌）的记录',
      blocks: [
        { p: '自2027年2月2日起，本停车场通过设置在入口及出口的摄像头拍摄车牌并读取车辆号码。不发放停车票。' },
        {
          table: {
            head: ['取得的信息', '利用目的'],
            rows: [
              ['车辆号码、车牌图像、入场日期时间、出场日期时间、所用出入口、结算记录', '停车费的计算与结算、出入场管理、适用合作店铺的优惠认证、满车管理、防止非法使用、发生事故及纠纷时的确认'],
              ['月租合同车辆的车辆号码（Park Direct通知的合同信息）', '登记月租合同车辆、允许出入场及注销登记'],
            ],
          },
        },
        { p: '记录保存在Amano株式会社的停车场管理系统（云服务）中，由Amano Management Service株式会社为本停车场的管理业务进行处理。保存期限按照Amano株式会社的规定。' },
        { p: '车辆号码在与其他信息对照后能够识别特定个人时，作为个人信息处理。' },
        {
          p: '车牌识别无票系统拍摄的图像，可能由提供该系统的Amano株式会社用于提升服务功能。建筑物内监控摄像头的录像用于防范犯罪和保障安全、确认事故及盗窃等事实以及维护设施；入口及出口的录像保存10天，其他各层保存30天，之后自动删除。能够查看录像的仅限本公司的管理负责人及安保委托方（ALSOK）的保安人员，除依法律规定等情况外，不向第三方提供。',
        },
        { h3: '监控摄像系统' },
        { p: '恕不接受用户查看或提供录像的请求。如在场内遭受损害，请向警方报案；本公司将根据警方的要求提供录像（停车场使用条款第15条）。' },
      ],
    },
    {
      h: '4. 向第三方提供・委托・外部服务',
      blocks: [
        { p: '除依法律规定的情况外，未经本人同意，本公司不向第三方提供个人信息。将部分业务委托给以下经营者并在必要范围内共享信息时，本公司对委托方进行适当监督。' },
        {
          ul: [
            '服务器・云服务商：Vercel Inc.（美国。网站的发布）、Supabase Inc.（美国。数据库及文件的保存，保存地点为东京区域）',
            '电子邮件的发送：Google LLC（美国。通过Gmail发送通知邮件）',
            'Amano株式会社：二维码优惠发券机的销售及设定（提供订购所需的合作店铺信息）、停车场管理系统（含车牌识别）的提供',
            'Amano Management Service株式会社：本停车场的管理业务',
          ],
        },
        { p: '本网站嵌入了Google地图等外部服务，并链接到Park Direct及其他外部网站。这些服务中的信息处理遵循各经营者的方针。' },
        { p: '本公司仅在取得公开合作店铺信息的同意时，才向公众公开其内容。公开内容不包含负责人的个人信息。' },
      ],
    },
    {
      h: '5. 安全管理措施・保存期限',
      blocks: [
        { p: '为防止个人信息的泄露、丢失或损毁，本公司采取以下措施。' },
        {
          ul: [
            '通信加密（TLS）、密码哈希处理、两步验证',
            '限制对管理画面的访问并记录操作日志',
            '按合作店铺分隔访问权限（各店铺只能查看本店铺的信息）',
            '身份证明文件等加密保存，仅限必要的负责人查看',
            '对员工进行培训并监督委托方',
          ],
        },
        { p: '保存期限如下，超过期限的信息将及时删除。' },
        {
          ul: [
            '身份证明文件等：审核完成后1年（未获批准时为3个月）',
            '未获批准申请的店名・法人编号等・拒绝日期・拒绝理由：自拒绝之日起3年',
            '请款单・付款・优惠认证记录：法令规定的期限（7年）',
            '店铺信息的刊登：撤回同意或合同终止后1个月内删除',
            '访问日志：1年',
            '车辆号码及出入场记录：Amano株式会社规定的期限',
          ],
        },
      ],
    },
    {
      h: '6. Cookie・访问分析',
      blocks: [
        {
          p: '本网站为保持登录状态及保存语言设置而使用Cookie。此外，为改进网站，本网站使用Vercel Inc.的访问分析工具（Vercel Web Analytics），统计浏览的页面、来源网站、国家・地区以及设备、操作系统和浏览器的类型。该工具不使用Cookie，也不收集可识别个人身份的信息。您可以在浏览器设置中禁用Cookie，但可能无法登录合作店铺专用页面。',
        },
      ],
    },
    {
      h: '7. 公开等请求・咨询・修订',
      blocks: [
        { p: '本人可就本公司持有的本人个人信息，请求通知利用目的、公开、更正・追加・删除、停止利用及停止向第三方提供。本公司在确认本人身份后，依照法令及时处理。' },
        { h3: '咨询窗口' },
        { dl: ['株式会社鈴江 个人信息咨询窗口', '埼玉县草加市濑崎1-7-20', '电话：+81-48-924-2401（受理时间 工作日 10:00～17:00）', '电子邮箱：info@suzue-soka.co.jp'] },
        { p: '本公司将根据法令修订或其他需要修订本政策，并在本网站公布。本政策以日文版为正式文本，英文版及中文（简体）版为参考译文。' },
      ],
    },
  ],
  enacted: '制定日期：2026年12月8日',
};

export const PRIVACY_POLICY = { ja, en, zh };
