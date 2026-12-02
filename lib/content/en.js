// English. The Japanese version is the official one.
const en = {
  name: 'Yatsuka Station East Exit Parking',
  description:
    'A 24-hour, 300-space multi-storey car park about a 3-minute walk from the East Exit of Yatsuka Station (Soka, Saitama). Hourly and monthly parking, EV charging and Times Car Share. Height limit 2.10 m — large cars and SUVs welcome.',
  meta: {
    title: 'Parking at Yatsuka Station | Yatsuka Station East Exit Parking',
    template: '%s | Yatsuka Station East Exit Parking',
    skip: 'Skip to main content',
    ogAlt: 'Outside view of Yatsuka Station East Exit Parking',
  },
  walk: 'About a 3-minute walk from the East Exit of Yatsuka Station',
  addressFull: '1-7-20 Sezaki, Soka-shi, Saitama',
  owner: { name: 'Suzue Co., Ltd.', address: '1-7-20 Sezaki, Soka-shi, Saitama' },
  support: { name: 'AMS Customer Support Center', operator: 'Amano Management Service Corporation', hours: '24 hours, 365 days', tel: '0120-951-365', telHref: 'tel:0120951365', telLabel: 'Toll-free (from within Japan)', codeNote: 'When you call, enter the site number 04672 when asked. (Not needed on the pay-machine intercom.)' },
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
    myPage: 'Partner page',
    adminPage: 'Admin',
    logout: 'Log out',
    menu: 'Menu',
    menuOpen: 'Open menu',
    mainMenu: 'Main menu',
    mainMenuMobile: 'Main menu (mobile)',
    quick: 'Quick links',
    call: 'Call',
    toTop: 'Home',
    language: 'Language',
  },

  hero: {
    eyebrow: 'Soka, Saitama · Yatsuka Station, Tobu Skytree Line',
    h1: ['Parking lot', 'right by Yatsuka Station', 'Monthly', 'Hourly'],
    lead: 'Both are available.',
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
      'All prices include tax.',
      'Payment: cash (1,000-yen notes and coins only). From 2 Feb 2027, also credit cards and e-money',
      'From 2 Feb 2027 the daytime rate (8:00–22:00) is ¥100 per 15 min. The maximum fees and the night rate do not change.',
    ],
  },

  calc: {
    title: 'Parking fee calculator',
    pcNote: 'Partner-store discounts not included',
    intro: 'Enter your arrival and departure date and time to see an estimate. Times use the 24-hour clock, Japan time (JST).',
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
    longStay: (h, tel) => `Stays longer than ${h} hours must be reported in advance to the AMS Customer Support Center (toll-free ${tel}, site number 04672).`,
    errors: {
      invalid: 'Please enter the arrival and departure dates.',
      order: 'Departure must be after arrival.',
    },
    notes: [
      'This is an estimate. The amount shown on the pay station is final.',
      'Units (20 min in the daytime, or 15 min for stays starting on or after 2 February 2027; 60 min at night) are counted from the entry time, and each unit is charged at the rate of the period in which it starts. A last part-unit is charged as a full unit.',
      'The maximum charge applies to each period (daytime 8:00–22:00: ¥1,200; night 22:00–8:00: ¥600).',
    ],
    monthlyNote: ['Partner-store and other discounts are not included. For long stays, please consider ', 'monthly parking', '.'],
  },

  access: {
    title: 'Access',
    items: ['About a 3-minute walk from the East Exit of Yatsuka Station (Tobu Skytree Line)', 'Front: two entrances and two exits', 'Back: one entrance, straight in from Nikko-kaido Avenue', 'Height limit 2.10 m'],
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
      { icon: 'station', t: 'About 3 minutes from the station', d: 'Tobu Isesaki Line, handy for park and ride' },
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
    ng: ['trucks and heavy vehicles', 'motorcycles (all two-wheelers)'],
    sep: ', ',
  },

  monthly: {
    telLabel: 'enquiries',
    telHours: '24 hours; after 20:00 emergencies only',
    title: 'Monthly parking',
    fee: 'Monthly fee',
    feeNote: '(incl. tax and management fees)',
    initial: 'Initial fee',
    initialNote: '(incl. tax, at sign-up only)',
    tags: ['24 h', 'Indoor', 'Large cars & SUVs', 'Any free space', 'Easy online contract', 'Credit card payment OK'],
    stepsTitle: 'How to apply',
    steps: ['Check availability on Park Direct', 'Apply online (screening)', 'Sign electronically and start parking'],
    cta: 'Check availability on Park Direct',
    note: 'Monthly contracts and payments are handled by Park Direct (Nealle Inc.). Their website is in Japanese.',
  },

  help: {
    signLead: 'For payment problems, an accident or broken equipment in the car park, please contact us.',
    how: [
      { by: 'Pay-machine intercom (with camera)', do: 'connects you directly to an operator.' },
      { by: 'By phone', do: 'enter the site number 04672 when asked.' },
    ],
    hoursShort: '24 hours',
    siteNoLabel: 'AMS site number',
    managedBy: 'Car park management: ',
    title: 'Help',
    intro:
      'The intercom on the pay station (with camera) connects you directly to an operator. For payment problems, a lost parking ticket, accidents or broken equipment, ask the operator on the spot.',
    operatorBy: 'Operated by ',
    langNote: 'The operator may only speak Japanese.',
  },

  partnerBand: {
    // Home card: short and persuasive, the details are on /partners (owner, 2026-12-02)
    title: 'Cover the parking fee and bring in customers who drive',
    text: 'Just hand your customer a QR discount ticket. Sign-up, usage and invoices are all online.',
    cta: 'See how it works and apply',
    contact: 'Contact: ',
    features: [
      { t: 'Bring in more customers', d: 'Customers can drive to your store without worrying about parking fees.' },
      { t: 'Check usage any time', d: 'See how many parking discounts were used each day.' },
      { t: 'Invoices online', d: 'Download monthly qualified invoices as PDFs. Pay by bank transfer.' },
      { t: 'Easy to set up', d: 'Amano Corporation delivers a pre-configured QR-code discount ticket issuer.' },
    ],
  },

  validator: {
    kicker: 'Validation machine for partner stores',
    name: 'Compact QR-code discount ticket issuer',
    alt: 'Compact QR-code discount ticket issuer: a white unit with blue buttons “1” and “2” on top',
    priceNote: '(incl. tax)',
    points: [
      'Buttons 1 and 2 issue up to two kinds of parking discount',
      'Amano Corporation sets your validation values before delivery',
      'Small enough to sit next to the register',
      'Paper and other supplies are sold at the official Amano shop',
    ],
  },

  security: {
    title: 'Security',
    items: [
      { t: 'Two-step verification', d: 'Partner portal sign-in is confirmed with a one-time code.' },
      { t: 'Data kept separate', d: 'Each partner store can only see its own information.' },
    ],
  },

  faq: {
    title: 'Frequently asked questions',
    items: [
      { q: 'Can I check the fee in advance?', a: 'Use the fee calculator: enter your arrival and departure times to see an estimate. The amount shown on the pay station is final.' },
      { q: 'How can I pay for hourly parking?', a: 'Cash (1,000-yen notes and coins only; 5,000-yen and 10,000-yen notes are not accepted). From 2 Feb 2027, also credit cards (Visa, Mastercard, JCB, American Express, Diners Club) and e-money (transit IC such as PASMO and Suica, nanaco, Rakuten Edy, WAON, iD, QUICPay).' },
      { q: 'What if the number plate recognition system (from 2 Feb 2027) cannot read my plate?', a: 'Tell us through the intercom on the exit pay machine, or call toll-free 0120-951-365 (site number 04672). We check the entry record and tell you the fee.' },
      { q: 'What if there is a problem with the pay station or an accident?', a: 'The pay-station intercom, or the toll-free number 0120-951-365 (site number 04672), connects you to the AMS Customer Support Center 24 hours a day. An operator will help you on the spot. The operator may only speak Japanese.' },
      { q: 'Do partner stores offer parking discounts?', a: 'Yes. When you shop at a partner store, the store can cover your parking fee. Please ask at the store.' },
      { q: 'Can I charge an electric car?', a: 'There are four 6 kW standard chargers. Use the Terra Charge app.' },
      { q: 'Can I park a large vehicle?', a: 'Vehicles up to 2.10 m high, 5.0 m long and 1.9 m wide can park. Trucks, heavy vehicles and motorcycles cannot.' },
      { q: 'How do I apply for monthly parking?', a: 'Check availability and apply online at Park Direct (website in Japanese). Monthly contracts and payments are handled by Park Direct (Nealle Inc.).' },
    ],
  },

  partnersPage: {
    // Placeholder logos on the home page until real shops are listed (owner, 2026-11-30)
    placeholders: ['Your Store\'s name', 'Your Restaurant\'s name', 'Your Clinic\'s name'],
    comingSoon: 'Coming soon...',
    title: 'Partner stores',
    metaDesc: 'About the partner-store parking program at Yatsuka Station East Exit Parking.',
    intro: 'When you shop at a partner store, the store can cover your parking fee. Please ask at the store.',
    loginTitle: 'For partner stores',
    loginDesc: 'Check usage and invoices (Japanese only)',
    bizTitle: 'For shops and businesses',
  },

  privacy: {
    cameraTitle: 'Security cameras',
    cameraText: 'Security cameras are installed in the car park. Recordings are used for crime prevention and safety. Footage from the entrances and exits is kept for 10 days and other footage for 30 days, then deleted automatically. We do not give footage to third parties except as required by law. We cannot show or give footage to users. If you suffer damage in the car park, please report it to the police; we provide footage when the police request it (Terms of use, Article 15).',
    title: 'Privacy policy',
    body: 'Our privacy policy is being prepared. The Japanese version will be the official one.',
    contact: (owner, tel) => [`For questions about personal information, please contact ${owner} (TEL `, tel, ').'],
  },

  footer: {
    line: '3-minute walk from Yatsuka Station East Exit · Open 24 hours · 300 spaces',
    operator: 'Operator',
    telHours: '(Weekdays 10:00–17:00, answered by an operator)',
    telHoursInline: ', weekdays 10:00–17:00, answered by an operator',
    links: { rates: 'Rates', access: 'Access', monthly: 'Monthly parking', news: 'News', partners: 'Partner stores', login: 'Partner login', terms: 'Terms of use (Japanese)', privacy: 'Privacy policy' },
    official: 'This is a translation. If it differs from the Japanese version, the Japanese version applies.',
  },
};

export default en;
