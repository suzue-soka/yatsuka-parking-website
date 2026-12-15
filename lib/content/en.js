// English. The Japanese version is the official one.
const en = {
  name: 'Yatsuka Station East Exit Parking',
  description:
    'A 24-hour, 300-space multi-storey car park about a 3-minute walk from the East Exit of Yatsuka Station (Soka, Saitama). Hourly and monthly parking, EV charging and Times Car Share. Height limit 2.10 m. Large cars and SUVs welcome.',
  meta: {
    title: 'Parking at Yatsuka Station | Yatsuka Station East Exit Parking',
    template: '%s | Yatsuka Station East Exit Parking',
    skip: 'Skip to main content',
    ogAlt: 'Outside view of Yatsuka Station East Exit Parking',
  },
  walk: 'About a 3-minute walk from the East Exit of Yatsuka Station',
  addressFull: '1-7-20 Sezaki, Soka-shi, Saitama',
  owner: { name: 'Suzue Co., Ltd.', address: '1-7-20 Sezaki, Soka-shi, Saitama' },
  support: { name: 'AMS Customer Support Center', operator: 'Amano Management Service Co.', hours: '24 hours, 365 days', tel: '0120-951-365', telHref: 'tel:0120951365', telLabel: 'Toll-free (from within Japan)', codeNote: 'When you call, enter the site number 04672 when asked. (Not needed on the pay-machine intercom.)' },
  yen: (n) => `¥${n}`,

  nav: {
    rates: 'Rates',
    calc: 'Fee calculator',
    access: 'Access',
    monthly: 'Monthly parking',
    support: 'Help',
    partners: 'Partner stores',
    partnerApply: 'Become a partner',
    login: 'Partner login',
    loginShort: 'Log in',
    myPage: 'Partner-only page',
    adminPage: 'Admin',
    logout: 'Log out',
    menu: 'Menu',
    menuOpen: 'Open menu',
    menuClose: 'Close menu',
    mainMenu: 'Main menu',
    mainMenuMobile: 'Main menu (mobile)',
    quick: 'Quick links',
    call: 'Call',
    toTop: 'Home',
    language: 'Language',
  },

  hero: {
    eyebrow: 'About a 3-minute walk from the East Exit of Yatsuka Station (Tobu Skytree Line)',  // walking time in the hero, its only place on the home page (owner, 2026-12-10)
    h1: ['Car park', 'right by Yatsuka Station', 'Monthly', 'Hourly'],
    lead: 'We offer both.',
    cta: { rates: 'See rates', calc: 'Calculate the fee', access: 'Access', monthly: 'Monthly parking' },
    facts: [
      ['Open 24 hours', '300 spaces', 'EV charging', 'Car sharing'],
      ['3 min walk to station', 'Indoor parking', 'Elevator', 'Restroom'],
      ['Security cameras', 'ALSOK security'],
    ],
    imgAlt: 'Outside view of Yatsuka Station East Exit Parking, a multi-storey car park',
  },

  news: {
    title: 'News',
    all: 'All news',
    back: '← All news',
    metaDesc: 'Notices about construction, maintenance and rate changes at Yatsuka Station East Exit Parking.',
    categories: { お知らせ: 'Notice', 工事: 'Construction', メンテナンス: 'Maintenance', 料金改定: 'Rate change' },
    translationNote: 'This is a translation. If it differs from the Japanese notice, the Japanese version applies.',
  },

  rates: {
    payTitle: 'Payment methods',
    payAt: 'Exit pay machine',
    payFoot: ['Receipts are issued when you pay'],
    payCash: 'Only 1,000-yen notes and coins are accepted.',
    payAvailable: 'Available now',
    title: 'Rates',
    subtitle: 'Hourly parking',
    taxPc: 'Tax included',
    max: 'Maximum',
    cards: [
      { key: 'day', band: 'Daytime', hours: '8:00–22:00', price: '100', per: '20 min', cap: '1,200', accent: true },
      { key: 'night', band: 'Night', hours: '22:00–8:00', price: '100', per: '60 min', cap: '600', accent: false },
    ],
    notes: [
      'Tax included',
      'Payment: cash (1,000-yen notes and coins only). From 2 February 2027, also cards and e-money',
      'From 2 February 2027,\nthe daytime rate (8:00–22:00) is ¥100 per 15 min.',
    ],
  },

  calc: {
    title: 'Parking fee calculator',
    pcNote: 'Partner-store discounts not included',
    intro: 'Enter your arrival and departure times (24-hour clock, Japan time) to see an estimate.',
    arrive: 'Arrival',
    leave: 'Departure',
    date: (l) => `${l} date`,
    hour: (l) => `${l} hour (24-hour clock)`,
    minute: (l) => `${l} minute`,
    from: 'From arrival:',
    preset: (h) => `${h} h`,
    estimate: 'Estimated fee (incl. tax)',
    free: (n) => `Free: ${n} minutes or less`,
    duration: 'Parking time',
    day: 'Daytime',
    night: 'Night',
    kinds: { day: 'Daytime', night: 'Night' },
    breakdown: (n) => `Breakdown by period (${n})`,
    th: ['Period', 'Date and time', 'Time', 'Fee'],
    capped: 'maximum applied',
    units: (n) => `${n} ${n === 1 ? 'unit' : 'units'}`,
    nextDay: (s) => `${s} (+1 day)`,
    worksNote: ['There is no charge from 29 January to 1 February 2027, during the equipment replacement work. The amount above does not reflect this. See the ', 'notice', '.'],
    longStay: (h, tel) => `Stays over ${h} hours must be reported in advance to the AMS Customer Support Center (toll-free ${tel}, site number 04672).`,
    errors: {
      invalid: 'Please enter the arrival and departure dates.',
      order: 'Departure must be after arrival.',
    },
    notes: [
      'This is an estimate. You pay the amount shown on the pay machine.',
      'The fee is charged in units counted from entry: 20 min in the daytime (15 min for stays that start on or after 2 February 2027) and 60 min at night. Each unit is charged at the rate of the period it starts in, and a part unit counts as a full unit.',
      'Maximums apply per period (daytime 8:00–22:00: ¥1,200; night 22:00–8:00: ¥600).',
    ],
    monthlyNote: ['Partner-store discounts not included. For long stays, see ', 'monthly parking', '.'],
  },

  access: {
    title: 'Access',
    items: ['Front: two entrances and two exits', 'Back: one entrance, straight in from Nikko-kaido Avenue (from 2 February 2027)', 'Height limit 2.10 m'],
    directions: 'Directions in Google Maps',
    mapTitle: 'Map of Yatsuka Station East Exit Parking',
    navNote: 'For car navigation, enter the Japanese address or phone number:',
  },

  facility: {
    title: 'Facilities',
    showAll: (n) => `Show all (${n})`,
    showLess: 'Show less',
    items: [
      { icon: 'h24', t: 'Open 24 hours', d: 'All year round' },
      { icon: 'capacity', t: 'Space for 300 cars', d: 'Self-park, four floors plus roof' },
      { icon: 'max', t: 'Maximum fees', d: 'Day ¥1,200, night ¥600' },
      { icon: 'size', t: 'Vehicle size', d: 'Height 2.10 m, length 5.0 m, width 1.9 m', href: '#vehicles' },
      { icon: 'ticketless', t: 'Number plate recognition', d: 'No ticket on entry', note: 'From 2 Feb 2027' },
      { icon: 'monthly', t: 'Monthly contracts', d: 'By the month', href: '#monthly' },
      { icon: 'partner', t: 'Partner store discounts', d: 'Discounts when you use a partner store' },
      { icon: 'support', t: '24-hour support', d: 'Intercom and toll-free number', href: '#support' },
      { icon: 'wheelchair', t: 'Wheelchair-accessible space', d: '1 space (1A, street level)' },
      { icon: 'toiletAccessible', t: 'Restrooms', d: 'Men, women, accessible' },
      { icon: 'elevator', t: 'Elevator', d: '1A–4A and RA' },
      { icon: 'card', t: 'Credit cards', d: 'Visa, Mastercard, JCB, American Express, Diners Club', brands: ['Visa', 'Mastercard', 'JCB', 'American Express', 'Diners Club'], note: 'From 2 Feb 2027' },
      { icon: 'emoney', t: 'E-money', d: 'Transit IC (PASMO, Suica, etc.), nanaco, Rakuten Edy, WAON, iD, QUICPay', brands: ['Transit IC (PASMO, Suica, etc.)', 'nanaco', 'Rakuten Edy', 'WAON', 'iD', 'QUICPay'], note: 'From 2 Feb 2027' },
      { icon: 'cash', t: 'Cash', d: '1,000-yen notes and coins only', brands: ['1,000-yen notes and coins only'], note: '' },
      { icon: 'receipt', t: 'Receipts', d: 'Issued when you pay' },
      { icon: 'ev', t: 'EV / PHV charging', d: '4 spaces, 6 kW standard' },
      { icon: 'carshare', t: 'Times Car Share', d: '2 cars, reserved spaces on 2A' },
      { icon: 'camera', t: 'Security cameras', d: 'Throughout the car park' },
      { icon: 'security', t: 'ALSOK security', d: 'Monitored 24 hours' },
    ],
    sideAlt: 'Side view of the car park, with parking on every floor',
    cornerAlt: 'The car park seen from the corner',
  },

  vehicles: {
    limitsTitle: 'Vehicles that cannot park',
    limits: [
      { icon: 'length', label: 'Length', value: 'over 5.0 m' },
      { icon: 'width', label: 'Width', value: 'over 1.9 m' },
      { icon: 'height', label: 'Height', value: 'over 2.10 m' },
      { icon: 'clearance', label: 'Ground clearance', value: 'under 15 cm' },
      { icon: 'load', label: 'Load capacity', value: 'over 2.0 t' },
    ],
    title: 'Vehicles that can park',
    example: 'e.g. ',
    ngLabel: 'Not allowed: ',
    ok: [
      { name: 'Kei cars', size: 'Length under 3.4 m, width under 1.48 m', ex: 'Alto, N-BOX, Tanto, Wagon R, Move, Hustler, Dayz' },
      { name: 'Compact cars', size: 'Length under 4.3 m, width under 1.7 m', ex: 'Aqua, Fit, Note, Freed, Swift, Solio, Passo' },
      { name: 'Mid-size cars', size: 'Length under 4.8 m, width under 1.8 m', ex: 'Prius, Corolla, Impreza, Axela' },
      { name: 'Minivans', size: 'Length under 4.8 m, width under 1.8 m', ex: 'Voxy, Serena, Noah, Step WGN, Esquire' },
      { name: 'Large cars and SUVs', size: 'Length under 5.0 m, width under 1.9 m', ex: 'Crown, Alphard, Vellfire, Harrier, X-Trail, CX-5, Forester' },
    ],
    ng: ['Trucks and heavy vehicles', 'motorcycles (all two-wheelers)'],
    sep: ', ',
  },

  monthly: {
    company: 'Nealle Inc.',
    telLabel: 'enquiries',
    telHours: '24 hours',
    title: 'Monthly parking',
    fee: 'Monthly fee',
    feeNote: '(incl. tax and management fees)',
    initial: 'Initial fee',
    initialNote: '(incl. tax, at sign-up only)',
    tags: ['24 h', 'Indoor', 'Large cars & SUVs', 'Park in any free space', 'Online contract', 'Credit cards accepted', 'Your space is held even when full'],
    stepsTitle: 'How to apply',
    steps: ['Check availability on Park Direct', 'Apply online (screening)', 'Sign electronically and start parking'],
    cta: 'Check availability on Park Direct',
    note: 'Monthly contracts and payments are handled by Park Direct (Nealle Inc.). Their website is in Japanese.',
  },

  // Contact line of each managing company (owner, 2026-12-05): the pill label, shared by all three
  contactLabel: 'Contact',

  help: {
    title: 'Help',
    hoursShort: '24 hours',
    siteNoLabel: 'Site number',
    intercom: 'Call us or use the pay machine intercom',
  },

  partnerBand: {
    // Home card: short and persuasive, the details are on /partners (owner, 2026-12-02)
    title: 'We are looking for partner stores',
    text: 'Hand your customer a QR discount ticket. Sign-up, usage and invoices are all online.',
    cta: 'Cost estimate · Apply',
    contact: 'Contact: ',
    hours: 'Weekdays 10:00–17:00, answered by our staff',
    features: [
      { t: 'Bring in more customers', d: 'Customers drive in without worrying about parking fees.' },
      { t: 'Check usage any time', d: 'Discounts used, day by day.' },
      { t: 'Invoices online', d: 'Monthly qualified invoices as PDFs. Pay by bank transfer.' },
      { t: 'Easy to set up', d: 'Amano Corporation delivers the machine ready to use.' },
    ],
  },

  validator: {
    name: 'Compact QR-code discount ticket issuer',
    alt: 'Compact QR-code discount ticket issuer: a white unit with blue buttons “1” and “2” on top',
    priceNote: '(incl. tax)',
    paper: { text: 'Paper roll SP-7 (57.5 mm wide, 65 m long): about 810 tickets per roll (80 mm tickets).', items: [{ name: 'Set of 10 rolls', price: '¥3,630' }, { name: 'Set of 60 rolls', price: '¥17,424' }] },
  },

  faq: {
    title: 'Frequently asked questions',
    // Short answers that link to the section holding the facts; a fact is never copied here (owner, 2026-12-10).
    groups: [
      {
        items: [
          { q: 'Can I check the fee in advance?', a: 'Enter your planned entry and exit times to see an estimate.', link: { href: '#calc', label: 'Parking fee calculator' } },
          { q: 'Can I park a large vehicle?', a: 'Check the size and weight limits.', link: { href: '#vehicles', label: 'Vehicles that cannot park' } },
          { q: 'Can I charge an electric car?', a: 'Yes, there are four 6 kW standard chargers. Use the Terra Charge app.' },
          { q: 'How do I apply for monthly parking?', a: 'Apply on the Park Direct website.', link: { href: '#monthly', label: 'Monthly parking' } },
        ],
      },
      {
        items: [
          { q: 'Can I pay with 5,000-yen or 10,000-yen notes?', a: 'No. See the other ways to pay.', link: { href: '#pay', label: 'Payment methods' } },
          { q: 'Pay machine trouble, an accident, or plate not read?', a: 'Help is available 24 hours a day. The operator may speak only Japanese.',
            // Shown only after Amano confirms (answer sheet No.31): AMANO_PLATE_NOT_READ_CONFIRMED in lib/content/pending.js
            aPending: 'If your plate is not read (from 2 February 2027), we check the entry record and tell you the fee.', link: { href: '#support', label: 'Help' } },
        ],
      },
    ],
  },

  partnersPage: {
    title: 'Partner stores',
    metaDesc: 'About the partner-store parking program at Yatsuka Station East Exit Parking.',
    intro: 'Partner stores can cover your parking fee. Ask at the store. QR discount tickets are valid until 23:59 on the day they are issued.',
    loginTitle: 'For partner stores',
    loginDesc: 'Check usage and invoices',
  },

  privacy: {
    title: 'Privacy policy',
  },

  footer: {
    navLabel: 'Footer menu',
    operator: 'Operator',
    telHours: '(Weekdays 10:00–17:00, answered by our staff)',
    groups: { parking: 'Parking', help: 'Help and contact', shops: 'For shops' },
    links: { rates: 'Rates', calc: 'Fee calculator', monthly: 'Monthly parking', access: 'Access', news: 'News', faq: 'FAQ', support: 'Help (24 hours)', contact: 'Contact the operator', partners: 'Partner stores', login: 'Partner login', terms: 'Terms of use (Japanese)', partnerTerms: 'Partner terms and conditions (Japanese)', privacy: 'Privacy policy' },
    telHoursInline: ', weekdays 10:00–17:00, answered by our staff',
    official: 'This is a translation. If it differs from the Japanese version, the Japanese version applies.',
  },
};

export default en;
