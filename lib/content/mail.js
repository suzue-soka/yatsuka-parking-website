import { isTime, timeHours } from '../value-items.js';
import { applyValuesText } from './apply-values.js';
// Emails sent by the site to partners (ja / en / zh). Plain text + simple HTML.
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const SIGN = {
  ja: ['谷塚駅東口共同駐車場', '株式会社鈴江', '埼玉県草加市瀬崎1-7-20', 'TEL 048-924-2401'],
  en: ['Yatsuka Station East Exit Parking', 'Suzue Co., Ltd.', '1-7-20 Sezaki, Soka-shi, Saitama, Japan', 'TEL +81-48-924-2401'],
  zh: ['谷塚站东口共同停车场', '株式会社铃江', '埼玉县草加市濑崎1-7-20', 'TEL 048-924-2401'],
};

// Greeting line of every email to a partner.
const T = {
  ja: { hello: (name) => `${name} 御中` },
  en: { hello: (name) => `Dear ${name},` },
  zh: { hello: (name) => `${name} 您好：` },
};

const RQ = {
  ja: {
    subject: (code) => `【谷塚駅東口共同駐車場】QR割引発券機の追加申請を承認しました（${code}）`,
    intro: '平素より谷塚駅東口共同駐車場をご利用いただき、誠にありがとうございます。\nQR割引発券機の追加申請を承認しました。貴店のご連絡先と下記の設定内容を、アマノ株式会社へお送りします。',
    change: {
      subject: (code) => `【谷塚駅東口共同駐車場】QR割引発券機の設定変更を承認しました（${code}）`,
      intro: '平素より谷塚駅東口共同駐車場をご利用いただき、誠にありがとうございます。\nQR割引発券機の設定変更の申請を承認しました。貴店のご連絡先と下記の新しい設定内容を、アマノ株式会社へお送りします。',
      note: 'アマノ株式会社から、設定変更のお手続きと費用のご案内が届きます。費用はアマノ株式会社へ直接お支払いください。',
    },
    machine: (n) => `QR割引発券機 ${n}台目`,
    note: 'アマノ株式会社から注文書が届きます。',
    portal: '提携店舗専用ページ',
    sep: '：',
  },
  en: {
    subject: (code) => `[Yatsuka Station East Exit Parking] Your request for more machines is approved (${code})`,
    intro: 'Thank you for being a partner of Yatsuka Station East Exit Parking.\nYour request for more QR discount ticket machines has been approved. We are sending your contact details and the settings below to Amano Corporation.',
    change: {
      subject: (code) => `[Yatsuka Station East Exit Parking] Your settings change is approved (${code})`,
      intro: 'Thank you for being a partner of Yatsuka Station East Exit Parking.\nYour request to change the settings of your QR discount ticket machines has been approved. We are sending your contact details and the new settings below to Amano Corporation.',
      note: 'Amano Corporation will contact you about the procedure and the cost of the change. Please pay Amano Corporation directly.',
    },
    machine: (n) => `Machine ${n}`,
    note: 'Amano Corporation sends you an order form.',
    portal: 'Partner-only page',
    sep: ': ',
  },
  zh: {
    subject: (code) => `【谷塚站东口共同停车场】追加二维码优惠发券机申请已批准（${code}）`,
    intro: '感谢您一直以来对谷塚站东口共同停车场的支持。\n您的追加二维码优惠发券机申请已获批准。我们会将贵店的联系方式和以下设定内容发送给 Amano 株式会社。',
    change: {
      subject: (code) => `【谷塚站东口共同停车场】二维码优惠发券机设置更改已批准（${code}）`,
      intro: '感谢您一直以来对谷塚站东口共同停车场的支持。\n您的二维码优惠发券机设置更改申请已获批准。我们会将贵店的联系方式和以下新设置发送给 Amano 株式会社。',
      note: 'Amano 株式会社会就更改手续和费用与贵店联系。费用请直接支付给 Amano 株式会社。',
    },
    machine: (n) => `第${n}台二维码优惠发券机`,
    note: 'Amano 株式会社会寄来订购单。',
    portal: '合作店铺页面',
    sep: '：',
  },
};

/** Email to the partner when the admin approves a request for extra machines.
 *  d.lines: one text per machine (its discount values), d.portalUrl. */
export function requestApprovedMail(lang, d) {
  const base = RQ[lang] || RQ.ja;
  // A settings change (owner, 2026-12-06) has its own subject, opening and closing lines
  const t = d.change ? { ...base, ...base.change } : base;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const rows = d.lines.map((l, i) => [t.machine(i + 1), l]);
  const text = [hello, '', t.intro, '', ...rows.map(([k, v]) => `${k}${t.sep}${v}`), '', t.note, `${t.portal}${t.sep}${d.portalUrl}`, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(t.intro).replace(/\n/g, '<br>')}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<p>${esc(t.note)}<br><a href="${esc(d.portalUrl)}">${esc(t.portal)}</a></p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.subject(d.code), text, html };
}

const MF = {
  ja: {
    subject: '【谷塚駅東口共同駐車場】二段階認証をリセットしました',
    body: 'ご依頼により、提携店舗専用ページの二段階認証（認証アプリと記憶した端末）をリセットしました。\n次回ログイン時は、メールでお送りする6桁の確認コードを入力してください。認証アプリを使う場合は、その画面から登録し直せます。\n\nこの操作に心当たりがない場合は、すぐに当社までご連絡ください。',
    login: 'ログイン',
  },
  en: {
    subject: '[Yatsuka Station East Exit Parking] Your two-step verification has been reset',
    body: 'As requested, we have reset the two-step verification (authenticator app and remembered devices) of your partner-only page.\nAt your next login, enter the 6-digit code we send by email. To use an authenticator app, you can register it again from that screen.\n\nIf you did not ask for this, please contact us immediately.',
    login: 'Log in',
  },
  zh: {
    subject: '【谷塚站东口共同停车场】已重置两步验证',
    body: '根据您的要求，我们已重置合作店铺页面的两步验证（验证器应用和已记住的设备）。\n下次登录时，请输入我们通过邮件发送的6位验证码。如需使用验证器应用，可在该页面重新登记。\n\n如果您没有提出此要求，请立即与我们联系。',
    login: '登录',
  },
};

// Login code by email (owner, 2026-12-13): purpose 'login' (second login step) or 'email_change'.
const LC = {
  ja: {
    subject: { login: '【谷塚駅東口共同駐車場】ログイン確認コード', email_change: '【谷塚駅東口共同駐車場】メールアドレス変更の確認コード' },
    intro: { login: '提携店舗専用ページのログイン確認コードです。', email_change: '提携店舗専用ページのログイン用メールアドレスを変更するための確認コードです。' },
    valid: 'このコードの有効期限は10分です。',
    notYou: 'お心当たりがない場合は、このメールを破棄し、パスワードを変更したうえで当社までご連絡ください。',
  },
  en: {
    subject: { login: '[Yatsuka Station East Exit Parking] Login code', email_change: '[Yatsuka Station East Exit Parking] Code to change your login email' },
    intro: { login: 'Here is your login code for the partner-only page.', email_change: 'Here is your code to change the login email of the partner-only page.' },
    valid: 'This code is valid for 10 minutes.',
    notYou: 'If you did not ask for this, ignore this email, change your password and contact us.',
  },
  zh: {
    subject: { login: '【谷塚站东口共同停车场】登录验证码', email_change: '【谷塚站东口共同停车场】更改邮箱验证码' },
    intro: { login: '这是合作店铺专用页面的登录验证码。', email_change: '这是更改合作店铺专用页面登录邮箱的验证码。' },
    valid: '此验证码有效期为10分钟。',
    notYou: '如果您没有进行此操作，请忽略此邮件，更改密码并与我们联系。',
  },
};

/** d: { code, purpose } */
export function loginCodeMail(lang, d) {
  const t = LC[lang] || LC.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const purpose = d.purpose === 'email_change' ? 'email_change' : 'login';
  const text = [t.intro[purpose], '', d.code, '', t.valid, t.notYou, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:16px;line-height:1.7;color:#1d2733">
<p>${esc(t.intro[purpose])}</p>
<p style="font-size:28px;font-weight:700;letter-spacing:6px;margin:12px 0">${esc(d.code)}</p>
<p>${esc(t.valid)}<br>${esc(t.notYou)}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.subject[purpose], text, html };
}

/** Email to the partner after the admin reset their two-step verification. */
export function mfaResetMail(lang, d) {
  const t = MF[lang] || MF.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const text = [hello, '', t.body, '', `${t.login}: ${d.loginUrl}`, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(t.body).replace(/\n/g, '<br>')}</p>
<p><a href="${esc(d.loginUrl)}">${esc(t.login)}</a></p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.subject, text, html };
}

const MI = {
  ja: {
    subject: (m) => `【谷塚駅東口共同駐車場】${m}分 ご請求書のお知らせ`,
    balanceSubject: (no) => `【谷塚駅東口共同駐車場】不足額のご請求（${no}）`,
    forName: (n) => `（${n} 御中）`,
    balanceIntro: (no) => `平素より谷塚駅東口共同駐車場をご利用いただき、誠にありがとうございます。\n請求書 ${no} のお支払いに不足がありましたので、不足額のご請求書を発行しました。提携店舗専用ページのダッシュボードで、ご確認とPDFのダウンロードができます。`,
    month: (ym) => `${Number(ym.slice(0, 4))}年${Number(ym.slice(5, 7))}月`,
    intro: (m) => `平素より谷塚駅東口共同駐車場をご利用いただき、誠にありがとうございます。\n${m}分の駐車割引認証のご請求書を発行しました。提携店舗専用ページのダッシュボードで、ご確認とPDFのダウンロードができます。`,
    rows: { no: '請求書番号', total: 'ご請求金額（税込）', due: 'お支払期限' },
    yen: (n) => `${n}円`,
    bank: 'お振込先：埼玉りそな銀行 草加支店 普通 1534126 カ）スズエ',
    attached: '請求書のPDFを添付しております。',
    portal: '請求書を見る',
    sep: '：',
  },
  en: {
    subject: (m) => `[Yatsuka Station East Exit Parking] Your invoice for ${m}`,
    balanceSubject: (no) => `[Yatsuka Station East Exit Parking] Invoice for the shortfall on ${no}`,
    forName: (n) => ` (${n})`,
    balanceIntro: (no) => `Thank you for being a partner of Yatsuka Station East Exit Parking.\nThe payment for invoice ${no} was short, so we have issued an invoice for the shortfall. You can view it and download the PDF on the dashboard of your partner-only page.`,
    month: (ym) => new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', timeZone: 'UTC' }),
    intro: (m) => `Thank you for being a partner of Yatsuka Station East Exit Parking.\nYour invoice for parking validations in ${m} has been issued. You can view it and download the PDF on the dashboard of your partner-only page.`,
    rows: { no: 'Invoice no.', total: 'Amount (incl. tax)', due: 'Due date' },
    yen: (n) => `¥${n}`,
    bank: 'Bank transfer: Saitama Resona Bank, Soka branch, ordinary 1534126, カ）スズエ',
    attached: 'The invoice PDF is attached.',
    portal: 'View invoice',
    sep: ': ',
  },
  zh: {
    subject: (m) => `【谷塚站东口共同停车场】${m}账单通知`,
    balanceSubject: (no) => `【谷塚站东口共同停车场】不足额账单（${no}）`,
    forName: (n) => `（${n}）`,
    balanceIntro: (no) => `感谢您一直以来对谷塚站东口共同停车场的支持。\n账单 ${no} 的付款金额不足，我们已开具不足额账单。可在合作店铺页面的概览中查看并下载PDF。`,
    month: (ym) => `${Number(ym.slice(0, 4))}年${Number(ym.slice(5, 7))}月`,
    intro: (m) => `感谢您一直以来对谷塚站东口共同停车场的支持。\n已开具${m}的停车优惠验证账单。可在合作店铺页面的概览中查看并下载PDF。`,
    rows: { no: '账单编号', total: '账单金额（含税）', due: '付款期限' },
    yen: (n) => `${n}日元`,
    bank: '汇款账户：埼玉りそな銀行 草加支店 普通 1534126 カ）スズエ',
    attached: '随附账单PDF。',
    portal: '查看账单',
    sep: '：',
  },
};

/** Email to the partner when a monthly invoice has been published. d: { name, month 'YYYY-MM', invoiceNo, total, due, url, attached } */
export function monthlyInvoiceMail(lang, d) {
  const t = MI[lang] || MI.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  // d.month null: a shortfall invoice (不足額のご請求) for d.balanceOf
  const m = d.month ? t.month(d.month) : null;
  const rows = [
    [t.rows.no, d.invoiceNo],
    [t.rows.total, t.yen(Number(d.total).toLocaleString('ja-JP'))],
    [t.rows.due, d.due],
  ];
  // The invoice PDF goes with the email (Jose 2026-12-22), so a recipient without a login (an accountant) has it
  const intro = (m ? t.intro(m) : t.balanceIntro(d.balanceOf)) + (d.attached ? `\n${t.attached}` : '');
  const text = [hello, '', intro, '', ...rows.map(([k, v]) => `${k}${t.sep}${v}`), '', t.bank, '', `${t.portal}${t.sep}${d.url}`, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(intro).replace(/\n/g, '<br>')}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<p>${esc(t.bank)}</p>
<p><a href="${esc(d.url)}">${esc(t.portal)}</a></p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  // The store's name in the subject (Jose 2026-12-22), so a company or accountant receiving several stores' invoices can tell them apart
  const subject = (m ? t.subject(m) : t.balanceSubject(d.balanceOf)) + (d.name ? t.forName(d.name) : '');
  return { subject, text, html };
}

// Overdue reminders (owner, 2026-11-16): 1 day and 7 days after the due date.
const OD = {
  ja: {
    subject: (no, s) => `【谷塚駅東口共同駐車場】${s === 2 ? '【再送】' : ''}お支払いのお願い（${no}）`,
    intro: (s) =>
      s === 2
        ? '平素より谷塚駅東口共同駐車場をご利用いただき、誠にありがとうございます。\n先日もご案内いたしましたが、下記のご請求につきまして、本日時点でまだ未払いの残高がございます。お手数ですが、至急お振込みくださいますようお願い申し上げます。'
        : '平素より谷塚駅東口共同駐車場をご利用いただき、誠にありがとうございます。\n下記のご請求につきまして、お支払期限を過ぎておりますが、本日時点で未払いの残高がございます。お手数ですが、お振込みくださいますようお願い申し上げます。',
    rows: { no: '請求書番号', total: 'ご請求金額（税込）', paid: 'ご入金済み', rest: '未払い残高', due: 'お支払期限' },
    crossed: '本メールと行き違いにお振込みいただいている場合は、ご容赦ください。',
    transfer: (code) => `お振込名義の先頭に提携店舗ID（${code}）を入れてください。`,
  },
  en: {
    subject: (no, s) => `[Yatsuka Station East Exit Parking] ${s === 2 ? 'Second reminder: ' : ''}Payment reminder (${no})`,
    intro: (s) =>
      s === 2
        ? 'Thank you for being a partner of Yatsuka Station East Exit Parking.\nFurther to our earlier reminder, the invoice below still has an outstanding balance. Please make the transfer as soon as possible.'
        : 'Thank you for being a partner of Yatsuka Station East Exit Parking.\nThe due date of the invoice below has passed and there is still an outstanding balance. Please make the transfer as soon as you can.',
    rows: { no: 'Invoice no.', total: 'Amount (incl. tax)', paid: 'Received', rest: 'Amount outstanding', due: 'Due date' },
    crossed: 'If you have already paid, please ignore this email.',
    transfer: (code) => `Please start the transfer name with your partner ID (${code}).`,
  },
  zh: {
    subject: (no, s) => `【谷塚站东口共同停车场】${s === 2 ? '【再次提醒】' : ''}付款提醒（${no}）`,
    intro: (s) =>
      s === 2
        ? '感谢您一直以来对谷塚站东口共同停车场的支持。\n继上次提醒之后，截至今日以下账单仍有未付余额。请尽快汇款。'
        : '感谢您一直以来对谷塚站东口共同停车场的支持。\n以下账单已过付款期限，截至今日仍有未付余额。请您尽快汇款。',
    rows: { no: '账单编号', total: '账单金额（含税）', paid: '已收款', rest: '未付余额', due: '付款期限' },
    crossed: '如您已在本邮件发出前后完成汇款，请忽略本邮件。',
    transfer: (code) => `汇款人名称请以合作店铺ID（${code}）开头。`,
  },
};

/** Reminder to the partner. d: { name, code, invoiceNo, total, paid, rest, due, stage, url } */
export function overdueMail(lang, d) {
  const t = OD[lang] || OD.ja;
  const m = MI[lang] || MI.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const y = (n) => m.yen(Number(n).toLocaleString('ja-JP'));
  const rows = [
    [t.rows.no, d.invoiceNo],
    [t.rows.total, y(d.total)],
    ...(d.paid > 0 ? [[t.rows.paid, y(d.paid)]] : []),
    [t.rows.rest, y(d.rest)],
    [t.rows.due, d.due],
  ];
  const intro = t.intro(d.stage);
  const after = [m.bank, t.transfer(d.code), '', t.crossed];
  const text = [hello, '', intro, '', ...rows.map(([k, v]) => `${k}${m.sep}${v}`), '', ...after, '', `${m.portal}${m.sep}${d.url}`, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(intro).replace(/\n/g, '<br>')}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<p>${esc(m.bank)}<br>${esc(t.transfer(d.code))}</p>
<p style="color:#5b6472">${esc(t.crossed)}</p>
<p><a href="${esc(d.url)}">${esc(m.portal)}</a></p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.subject(d.invoiceNo, d.stage), text, html };
}

/** Daily list of overdue invoices for 鈴江 (Japanese). d: { today, rows: [{ code, name, no, due, late, rest, sent }], url } */
export function overdueListMail(d) {
  const total = d.rows.reduce((s, r) => s + r.rest, 0);
  const yen = (n) => `${Number(n).toLocaleString('ja-JP')}円`;
  const head = ['提携店舗', '請求書番号', 'お支払期限', '経過日数', '未払い残高', '本日の督促'];
  const cells = (r) => [`${r.code} ${r.name || ''}`, r.no, r.due, `${r.late}日`, yen(r.rest), r.sent || '—'];
  const subject = `【管理】支払期限超過の請求書 ${d.rows.length}件（${d.today}）`;
  const text = [
    `${d.today} 時点で、お支払期限を過ぎた未払いの請求書が ${d.rows.length}件 あります（未払い残高 合計 ${yen(total)}）。`,
    '',
    ...d.rows.map((r) => cells(r).join(' / ')),
    '',
    `請求書一覧：${d.url}`,
  ].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:14px;line-height:1.6;color:#1d2733">
<p>${esc(d.today)} 時点で、お支払期限を過ぎた未払いの請求書が <b>${d.rows.length}件</b> あります（未払い残高 合計 <b>${esc(yen(total))}</b>）。</p>
<table style="border-collapse:collapse"><tr>${head.map((h) => `<th style="text-align:left;padding:6px 12px 6px 0;color:#5b6472;border-bottom:2px solid #003870">${esc(h)}</th>`).join('')}</tr>
${d.rows.map((r) => `<tr>${cells(r).map((c, i) => `<td style="padding:6px 12px 6px 0;border-bottom:1px solid #e3e7ed;${i >= 3 && i <= 4 ? 'text-align:right' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('\n')}
</table>
<p><a href="${esc(d.url)}">請求書一覧を開く</a></p>
</div>`;
  return { subject, text, html };
}

/** Email to Amano when 鈴江 approves a shop or its extra machines (owner's flow, 2026-11-30): the shop's
 *  contact details and the machine settings, so Amano sends the order form to the shop. Japanese only.
 *  The Partner ID is 鈴江's own number and is not sent to Amano; each button carries its 店No. (owner, 2026-12-06).
 *  d: { name, representative, contact, address, phone, email, hours, machines: [text per machine], paper } */
/** Email to Amano on a partner's end date (owner, 2026-12-09): disable the use of the shop's QR割引発券機 in the
 * parking system. Billing is not mentioned: Amano bills whoever asks for the job (owner, 2026-12-09).
 * d: { name, address, phone, end, machines: [[label, text]] } */
export function amanoDisableMail(d) {
  const sign = SIGN.ja;
  const hello = ['アマノ株式会社', 'ご担当者様'];
  const intro = [
    'いつもお世話になっております。株式会社鈴江でございます。',
    '',
    `谷塚駅東口共同駐車場の下記の提携店舗との契約が、${d.end}をもって終了いたします。`,
    'つきましては、当駐車場のシステムにおける同店舗のQR割引発券機の利用を無効にしていただきますようお願い申し上げます。',
  ];
  const shop = [
    [d.own ? '会社名' : '店舗名', d.name],
    ['所在地', d.address],
    ['電話番号', d.phone],
    ['契約終了日', d.end],
  ].filter(([, v]) => v);
  const h1 = '■ 店舗';
  const h2 = `■ 無効にするQR割引発券機（${d.machines.length}台）`;
  const after = ['ご不明な点がございましたら、このメールへのご返信、またはお電話にてご連絡ください。'];
  const auto = '※このメールは、提携店舗の契約終了日に自動送信しています。';
  const line = ([k, v]) => `${k}：${v}`;
  const text = [...hello, '', ...intro, '', h1, ...shop.map(line), '', h2, ...d.machines.map(line), '', ...after, '', auto, '', '――――――――――', ...sign].join('\n');
  const table = (rows) =>
    `<table style="border-collapse:collapse;margin:8px 0 16px">${rows
      .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700;white-space:nowrap">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
      .join('')}</table>`;
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${hello.map(esc).join('<br>')}</p>
<p>${intro.filter(Boolean).map(esc).join('<br>')}</p>
<h3 style="font-size:15px;margin:16px 0 0">${esc(h1)}</h3>${table(shop)}
<h3 style="font-size:15px;margin:16px 0 0">${esc(h2)}</h3>${table(d.machines)}
<p>${after.map(esc).join('<br>')}</p>
<p style="color:#5b6472;font-size:13px">${esc(auto)}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: `【QR割引発券機の利用無効化のお願い】${d.name} 様｜谷塚駅東口共同駐車場`, text, html };
}

export function amanoOrderMail(d) {
  const sign = SIGN.ja;
  const shop = [
    // Both names (owner, 2026-12-24 "+++"): the company for Amano's order form, the store for the shop
    ['会社名', d.company],
    ['店舗名', d.name],
    ['代表者名', d.representative],
    ['ご担当者名', d.contact],
    ['所在地', d.address],
    ['電話番号', d.phone],
    ['メールアドレス', d.email],
    ['営業時間', d.hours],
    ['設定変更の対象', d.change ? d.target : null],
    ['適用開始の希望日', d.change ? d.start : null],
  ].filter(([, v]) => v);
  // A machine is either its text (numbered 1, 2, … here) or [label, text] with the shop's machine number.
  const machineRows = d.machines.map((m, i) => (Array.isArray(m) ? m : [`QR割引発券機${i + 1}`, m]));
  // The store name the shop wants printed on its QR discount tickets, Amano's ②店舗名 (owner, 2026-12-11)
  const machines = d.ticketName ? [['QR割引券の店舗名（②店舗名）', d.ticketName], ...machineRows] : machineRows;
  // The paper roll set the shop chose in its application (owner, 2026-12-07), under the machine settings
  const h3 = '■ ロール紙（初回のご注文）';
  const hello = ['アマノ株式会社', 'ご担当者様'];
  // Settings change (owner, 2026-12-06): how Amano handles a reprogramming and what it costs is not
  // confirmed yet, so the mail only asks Amano to guide the shop directly.
  // Suzue's own machines (owner, 2026-12-22): the same email, but Suzue orders and the order form comes to Suzue.
  const intro = d.own
    ? [
        'いつもお世話になっております。株式会社鈴江でございます。',
        '',
        '谷塚駅東口共同駐車場で使用する弊社のQR割引発券機（代替機）を注文いたします。',
        'つきましては、QR割引発券機（省スペース型QRコード割引券発行機）の注文書を、弊社へお送りくださいますようお願い申し上げます。',
      ]
    : d.change
    ? [
        'いつもお世話になっております。株式会社鈴江でございます。',
        '',
        '谷塚駅東口共同駐車場の下記の提携店舗から、QR割引発券機の設定変更のお申し込みがあり、承認いたしました。',
        'つきましては、設定変更のお手続きと費用につきまして、下記の店舗様へ直接ご案内くださいますようお願い申し上げます。',
      ]
    : d.additional
    ? [
        'いつもお世話になっております。株式会社鈴江でございます。',
        '',
        '谷塚駅東口共同駐車場の下記の提携店舗から、QR割引発券機の追加のお申し込みがあり、承認いたしました。',
        'つきましては、追加分のQR割引発券機（省スペース型QRコード割引券発行機）の注文書を、下記の店舗様へ直接お送りくださいますようお願い申し上げます。',
      ]
    : [
        'いつもお世話になっております。株式会社鈴江でございます。',
        '',
        '谷塚駅東口共同駐車場の提携店舗として、下記の店舗を承認いたしました。',
        'つきましては、QR割引発券機（省スペース型QRコード割引券発行機）の注文書を、下記の店舗様へ直接お送りくださいますようお願い申し上げます。',
      ];
  const h1 = d.own ? '■ ご連絡先' : '■ 店舗のご連絡先';
  const h2 = `■ ${d.change ? '変更後のQR割引発券機' : d.additional ? '追加するQR割引発券機' : 'QR割引発券機'}の設定内容（${machineRows.length}台）`;
  const after = [
    ...(d.own ? [] : [d.change ? '設定変更の費用のお支払い等につきましては、店舗様と直接お進めください。' : '注文書のご返送、代金のお支払い、納品につきましては、店舗様と直接お進めください。']),
    'ご不明な点がございましたら、このメールへのご返信、またはお電話にてご連絡ください。',
  ];
  const auto = d.own ? null : d.change ? '※このメールは、QR割引発券機の設定変更の承認時に自動送信しています。' : d.additional ? '※このメールは、QR割引発券機の追加の承認時に自動送信しています。' : '※このメールは、提携店舗の承認時に自動送信しています。';
  const line = ([k, v]) => `${k}：${v}`;
  const text = [...hello, '', ...intro, '', h1, ...shop.map(line), '', h2, ...machines.map(line), '', ...(d.paper ? [h3, d.paper, ''] : []), ...after, '', ...(auto ? [auto, ''] : []), '――――――――――', ...sign].join('\n');
  const table = (rows) =>
    `<table style="border-collapse:collapse;margin:8px 0 16px">${rows
      .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700;white-space:nowrap">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
      .join('')}</table>`;
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${hello.map(esc).join('<br>')}</p>
<p>${intro.filter(Boolean).map(esc).join('<br>')}</p>
<p style="font-weight:700;margin-bottom:0">${esc(h1)}</p>
${table(shop)}
<p style="font-weight:700;margin-bottom:0">${esc(h2)}</p>
${table(machines)}
${d.paper ? `<p style="font-weight:700;margin-bottom:0">${esc(h3)}</p>\n<p style="margin-top:8px">${esc(d.paper)}</p>` : ''}
<p>${after.map(esc).join('<br>')}</p>
${auto ? `<p style="color:#5b6472;font-size:13px">${esc(auto)}</p>` : ''}
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  const subject = d.own
    ? `【QR割引発券機の注文書送付のお願い】${d.name}｜谷塚駅東口共同駐車場`
    : d.change ? `【QR割引発券機の設定変更のお願い】${d.name} 様｜谷塚駅東口共同駐車場` : `【QR割引発券機${d.additional ? '（追加）' : ''}の注文書送付のお願い】${d.name} 様｜谷塚駅東口共同駐車場`;
  return { subject, text, html };
}

// Application received, rejected, and the notice to 鈴江 (owner, 2026-12-06: the shop saw only a message on
// the screen, a rejected shop got no answer, and 鈴江 saw a new application only on the admin overview).
const AP = {
  ja: {
    subject: '【谷塚駅東口共同駐車場】提携店舗のお申し込みを受け付けました',
    intro: 'このたびは谷塚駅東口共同駐車場の提携店舗にお申し込みいただき、誠にありがとうございます。\n下記の内容でお申し込みを受け付けました。内容を確認のうえ、7営業日以内に結果をメールでご連絡いたします。',
    hours: '営業時間',
    machine: (n) => `QR割引発券機 ${n}台目`,
    button: (n) => `ボタン${n}`,
    full: '全額無料',
    yen: (n) => `${n}円`,
    list: '、',
    nextTitle: '承認後の流れ',
    next: [
      '提携店舗専用ページへのご招待メールをお送りします。パスワードを設定してください。ログイン時は、メールでお送りする確認コードを入力します。',
      'アマノ株式会社から注文書が届きます。',
    ],
    note: 'ご不明な点は、このメールにご返信いただくか、お電話でお問い合わせください。',
    fixSubject: '【谷塚駅東口共同駐車場】お申し込み内容の修正と再申請のお願い',
    fix: 'このたびは谷塚駅東口共同駐車場の提携店舗にお申し込みいただき、誠にありがとうございます。\nお申し込み内容について、下記のとおりご確認をお願いいたします。',
    fixChanges: '当社で修正した項目',
    fixBefore: '修正前',
    fixAfter: '修正後',
    fixDoc: '確認書類をあらためてご提出ください。',
    fixButton: '内容を確認して再申請する',
    fixHow: '下のボタンからお申し込みフォームを開き、修正した項目（「当社で修正」と表示）を含めて内容をご確認のうえ、「再申請する」を押してください。',
    fixUntil: (d) => `${d}までに再申請がない場合、お申し込みは無効となり、ご提出の書類は削除いたします。`,
    fixNote: 'このリンクは貴店専用です。他の方に転送しないでください。',
    remindSubject: '【谷塚駅東口共同駐車場】再申請の期限が近づいています',
    remind: '先日お送りしたお申し込み内容の修正と再申請のお願いについて、再申請の期限が近づいています。',
    remindLink: '下のボタンからお申し込みフォームを開き、内容をご確認のうえ、「再申請する」を押してください。先日のメールのリンクは使えなくなりましたので、このメールのリンクをお使いください。',
    resubSubject: '【谷塚駅東口共同駐車場】再申請を受け付けました',
    resubIntro: '再申請をいただき、誠にありがとうございます。\n下記の内容で再申請を受け付けました。内容を確認のうえ、結果をメールでご連絡いたします。',
    rejectSubject: '【谷塚駅東口共同駐車場】提携店舗のお申し込みについて',
    reject: 'このたびは谷塚駅東口共同駐車場の提携店舗にお申し込みいただき、誠にありがとうございました。\n慎重に検討いたしましたが、誠に残念ながら、今回はお申し込みをお受けできない結果となりました。\n何卒ご了承くださいますようお願い申し上げます。',
    rejectNote: 'ご不明な点は、お電話でお問い合わせください。',
    sep: '：',
  },
  en: {
    subject: '[Yatsuka Station East Exit Parking] We have received your partner application',
    intro: 'Thank you for applying to the partner program of Yatsuka Station East Exit Parking.\nWe have received your application with the details below. We will review it and email you the result within 7 working days.',
    hours: 'Opening hours',
    machine: (n) => `Machine ${n}`,
    button: (n) => `Button ${n}`,
    full: 'Whole fee covered',
    yen: (n) => `¥${n}`,
    list: ', ',
    nextTitle: 'After approval',
    next: [
      'We will send you an invitation to the partner-only page. After you set a password, you log in with a code we send by email.',
      'Amano Corporation sends you an order form.',
    ],
    note: 'If you have any questions, simply reply to this email or call us.',
    fixSubject: '[Yatsuka Station East Exit Parking] Please check and re-submit your partner application',
    fix: 'Thank you for applying to the partner program of Yatsuka Station East Exit Parking.\nPlease check the following points about your application.',
    fixChanges: 'Items we corrected',
    fixBefore: 'Before',
    fixAfter: 'After',
    fixDoc: 'Please send the proof document again.',
    fixButton: 'Check and re-submit',
    fixHow: 'Open your application form with the button below, check it, including the corrected items (marked "Corrected by us"), and press "Re-submit".',
    fixUntil: (d) => `If we do not receive your re-submission by ${d}, the application lapses and the document you sent is deleted.`,
    fixNote: 'This link is for your store only. Please do not forward it.',
    remindSubject: '[Yatsuka Station East Exit Parking] Your re-submission deadline is near',
    remind: 'We recently asked you to check and re-submit your partner application. The deadline for re-submission is near.',
    remindLink: 'Open your application form with the button below, check it and press "Re-submit". The link in our earlier email no longer works; please use the link in this email.',
    resubSubject: '[Yatsuka Station East Exit Parking] We have received your re-submission',
    resubIntro: 'Thank you for re-submitting your application.\nWe have received it with the details below. We will review it and email you the result.',
    rejectSubject: '[Yatsuka Station East Exit Parking] Your partner application',
    reject: 'Thank you for applying to the partner program of Yatsuka Station East Exit Parking.\nWe have reviewed your application and are sorry that we cannot accept it this time.',
    rejectNote: 'If you have any questions, please call us.',
    sep: ': ',
  },
  zh: {
    subject: '【谷塚站东口共同停车场】已收到您的合作店铺申请',
    intro: '感谢您申请成为谷塚站东口共同停车场的合作店铺。\n我们已收到以下内容的申请。确认内容后，将在7个工作日内通过邮件通知您结果。',
    hours: '营业时间',
    machine: (n) => `第${n}台二维码优惠发券机`,
    button: (n) => `按钮${n}`,
    full: '全额免费',
    yen: (n) => `${n}日元`,
    list: '、',
    nextTitle: '批准后的流程',
    next: [
      '我们会发送合作店铺专用页面的邀请邮件。请设置密码。登录时输入我们通过邮件发送的验证码。',
      'Amano 株式会社会寄来订购单。',
    ],
    note: '如有疑问，请直接回复本邮件或致电联系我们。',
    fixSubject: '【谷塚站东口共同停车场】请确认并重新提交您的申请',
    fix: '感谢您申请成为谷塚站东口共同停车场的合作店铺。\n关于您的申请内容，请确认以下事项。',
    fixChanges: '我司修改的项目',
    fixBefore: '修改前',
    fixAfter: '修改后',
    fixDoc: '请重新提交确认文件。',
    fixButton: '确认内容并重新提交',
    fixHow: '请点击下方按钮打开申请表，确认包括已修改项目（标有“我司已修改”）在内的内容后，点击“重新提交”。',
    fixUntil: (d) => `如在${d}之前未重新提交，申请将失效，您提交的文件将被删除。`,
    fixNote: '此链接仅供贵店使用，请勿转发。',
    remindSubject: '【谷塚站东口共同停车场】重新提交的期限即将到来',
    remind: '关于我们日前请您修改并重新提交申请一事，重新提交的期限即将到来。',
    remindLink: '请点击下方按钮打开申请表，确认内容后点击“重新提交”。之前邮件中的链接已无法使用，请使用本邮件中的链接。',
    resubSubject: '【谷塚站东口共同停车场】已收到您重新提交的申请',
    resubIntro: '感谢您重新提交申请。\n我们已收到以下内容的申请。确认内容后，将通过邮件通知您结果。',
    rejectSubject: '【谷塚站东口共同停车场】关于您的合作店铺申请',
    reject: '感谢您申请成为谷塚站东口共同停车场的合作店铺。\n经慎重考虑，很遗憾此次无法接受您的申请。\n敬请谅解。',
    rejectNote: '如有疑问，请致电联系我们。',
    sep: '：',
  },
};

/** One line per machine: "ボタン1 3時間、ボタン2 全額無料". items: [{ values: ['t3', 'full'] }, …] */
export function machineLines(lang, items) {
  const t = AP[lang] || AP.ja;
  // A time ticket reads 3時間 / 3 hours / 3小时 (owner, 2026-12-24)
  const value = (v) => (v === 'full' ? t.full : isTime(v) ? applyValuesText(lang).timeTicket(timeHours(v)) : t.yen(Number(v).toLocaleString('ja-JP')));
  return (items || []).map((m) => (m?.values || []).map((v, i) => `${t.button(i + 1)} ${value(v)}`).join(t.list));
}

/** Email to the shop right after it applied. d: { name, hours, items } */
export function applicationReceivedMail(lang, d) {
  const t = AP[lang] || AP.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const rows = [[t.hours, d.hours], ...machineLines(lang, d.items).map((l, i) => [t.machine(i + 1), l])].filter(([, v]) => v);
  // A re-submission (owner, 2026-12-09) has its own subject and opening
  const intro = d.resubmit ? t.resubIntro : t.intro;
  const text = [hello, '', intro, '', ...rows.map(([k, v]) => `${k}${t.sep}${v}`), '', t.nextTitle, ...t.next.map((x, i) => `${i + 1}. ${x}`), '', t.note, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(intro).replace(/\n/g, '<br>')}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<p style="margin-bottom:4px"><strong>${esc(t.nextTitle)}</strong></p>
<ol style="margin-top:0">${t.next.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
<p style="color:#5b6472;font-size:13px">${esc(t.note)}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: d.resubmit ? t.resubSubject : t.subject, text, html };
}

/** Email to the shop when its application is rejected. The reason stays in the admin record. d: { name } */
export function applicationRejectedMail(lang, d) {
  const t = AP[lang] || AP.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const text = [hello, '', t.reject, '', t.rejectNote, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(t.reject).replace(/\n/g, '<br>')}</p>
<p style="color:#5b6472;font-size:13px">${esc(t.rejectNote)}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.rejectSubject, text, html };
}

/**
 * Email to the shop when Suzue corrected its application or asks it to check something (owner, 2026-12-09):
 * the message, the corrected items (before → after), whether a new document is needed, and the personal link
 * to the re-submission form, valid until `until`. d: { name, note, changes: [[label, before, after]], needDoc, url, until }
 */
export function applicationChangesMail(lang, d) {
  const t = AP[lang] || AP.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const changes = d.changes || [];
  const text = [
    hello,
    '',
    t.fix,
    '',
    ...(d.note ? [d.note, ''] : []),
    ...(changes.length ? [t.fixChanges, ...changes.map(([k, a, b]) => `・${k}${t.sep}${a || '—'} → ${b || '—'}`), ''] : []),
    ...(d.needDoc ? [t.fixDoc, ''] : []),
    t.fixHow,
    `${t.fixButton}: ${d.url}`,
    '',
    t.fixUntil(d.until),
    t.fixNote,
    '',
    '――――――――――',
    ...sign,
  ].join('\n');
  const cell = 'padding:6px 12px 6px 0;vertical-align:top';
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(t.fix).replace(/\n/g, '<br>')}</p>
${d.note ? `<p style="border-left:3px solid #f27420;padding:4px 0 4px 12px">${esc(d.note).replace(/\n/g, '<br>')}</p>` : ''}
${
  changes.length
    ? `<p style="margin-bottom:4px"><strong>${esc(t.fixChanges)}</strong></p>
<table style="border-collapse:collapse;margin:0 0 12px"><tr><th style="${cell};text-align:left"></th><th style="${cell};text-align:left;color:#5b6472">${esc(t.fixBefore)}</th><th style="${cell};text-align:left;color:#5b6472">${esc(t.fixAfter)}</th></tr>${changes
        .map(([k, a, b]) => `<tr><th style="${cell};text-align:left;color:#5b6472">${esc(k)}</th><td style="${cell}">${esc(a || '—')}</td><td style="${cell};font-weight:700">${esc(b || '—')}</td></tr>`)
        .join('')}</table>`
    : ''
}
${d.needDoc ? `<p><strong>${esc(t.fixDoc)}</strong></p>` : ''}
<p>${esc(t.fixHow)}</p>
<p><a href="${esc(d.url)}" style="display:inline-block;background:#f47521;color:#1d2733;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px">${esc(t.fixButton)}</a></p>
<p>${esc(t.fixUntil(d.until))}</p>
<p style="color:#5b6472;font-size:13px">${esc(t.fixNote)}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.fixSubject, text, html };
}

/**
 * Reminder to the shop 5 working days before its re-submission link ends (owner, 2026-12-09). Only the
 * link's hash is stored, so the reminder carries a new link and the earlier one stops working.
 * d: { name, url, until }
 */
export function resubmitReminderMail(lang, d) {
  const t = AP[lang] || AP.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const text = [hello, '', t.remind, '', t.remindLink, `${t.fixButton}: ${d.url}`, '', t.fixUntil(d.until), t.fixNote, '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(t.remind)}</p>
<p>${esc(t.remindLink)}</p>
<p><a href="${esc(d.url)}" style="display:inline-block;background:#f47521;color:#1d2733;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px">${esc(t.fixButton)}</a></p>
<p>${esc(t.fixUntil(d.until))}</p>
<p style="color:#5b6472;font-size:13px">${esc(t.fixNote)}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.remindSubject, text, html };
}

/** Notice to 鈴江's own mailbox about a shop's request for extra machines (Japanese; owner, 2026-12-09).
 * d: { name, code, items, url } */
export function machineRequestNotice(d) {
  const rows = [
    ['店舗名', d.code ? `${d.name}（${d.code}）` : d.name],
    ...machineLines('ja', d.items).map((l, i) => [`追加のQR割引発券機 ${i + 1}台目`, l]),
  ].filter(([, v]) => v);
  const intro = '提携店舗から、QR割引発券機の追加の申請がありました。管理画面で内容を確認し、承認または却下してください。';
  const text = [intro, '', ...rows.map(([k, v]) => `${k}：${v}`), '', `管理画面：${d.url}`].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(intro)}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<p><a href="${esc(d.url)}">管理画面で開く</a></p>
</div>`;
  return { subject: `【提携店舗】QR割引発券機の追加申請：${d.name}`, text, html };
}

/** Notice to 鈴江's own mailbox about a new application (Japanese). d: { name, contact, phone, email, hours, items, url } */
export function newApplicationNotice(d) {
  const rows = [
    ['店舗名', d.name],
    ['ご担当者名', d.contact],
    ['電話番号', d.phone],
    ['メールアドレス', d.email],
    ['営業時間', d.hours],
    ...machineLines('ja', d.items).map((l, i) => [`QR割引発券機 ${i + 1}台目`, l]),
  ].filter(([, v]) => v);
  const intro = d.resubmit
    ? '修正をお願いした提携店舗のお申し込みが再申請されました。管理画面で内容を確認し、承認または却下してください。'
    : '提携店舗の新しいお申し込みがありました。管理画面で内容を確認し、承認または却下してください。';
  const text = [intro, '', ...rows.map(([k, v]) => `${k}：${v}`), '', `管理画面：${d.url}`].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(intro)}</p>
<table style="border-collapse:collapse;margin:12px 0">${rows
    .map(([k, v]) => `<tr><th style="text-align:left;padding:6px 16px 6px 0;color:#5b6472;font-weight:700">${esc(k)}</th><td style="padding:6px 0">${esc(v)}</td></tr>`)
    .join('')}</table>
<p><a href="${esc(d.url)}">管理画面で開く</a></p>
</div>`;
  return { subject: `【提携店舗】${d.resubmit ? '再申請' : '新しいお申し込み'}：${d.name}`, text, html };
}

// Invitation to the partner-only page after approval, sent by the site itself (owner, 2026-12-06) so the
// shop reads what comes next: password, two-step verification (email code, app optional; owner 2026-12-13), Amano's order form.
const INV = {
  ja: {
    subject: '【谷塚駅東口共同駐車場】提携店舗専用ページへのご招待',
    intro: '提携店舗のお申し込みを承認いたしました。下のボタンから提携店舗専用ページのパスワードを設定してください。',
    button: 'パスワードを設定する',
    stepsTitle: 'ご利用開始までの流れ',
    steps: [
      'パスワード（12文字以上）を設定します。',
      'ログイン時に、メールでお送りする6桁の確認コードを入力します（二段階認証）。「この端末を記憶する」を選んだ端末では30日間不要です。認証アプリ（Google Authenticator など）を使うこともできます。',
      'アマノ株式会社から注文書が届きます。',
    ],
    note: (until) => `このリンクは${until}まで有効で、1回だけ使えます。期限が過ぎた場合は、ログイン画面の「パスワードを忘れた場合」から設定できます。`,
  },
  en: {
    subject: '[Yatsuka Station East Exit Parking] Invitation to the partner-only page',
    intro: 'Your partner application has been approved. Please set your password for the partner-only page with the button below.',
    button: 'Set your password',
    stepsTitle: 'Steps until you start',
    steps: [
      'Set a password (12 characters or more).',
      'At login you enter the 6-digit code we send by email (two-step verification). Not needed for 30 days on a device where you choose "Remember this device". You can also use an authenticator app (Google Authenticator, etc.).',
      'Amano Corporation sends you an order form.',
    ],
    note: (until) => `This link works once, until ${until}. After that, use "Forgot your password?" on the login page.`,
  },
  zh: {
    subject: '【谷塚站东口共同停车场】合作店铺专用页面邀请',
    intro: '您的合作店铺申请已获批准。请点击下方按钮设置合作店铺专用页面的密码。',
    button: '设置密码',
    stepsTitle: '开始使用前的流程',
    steps: [
      '设置密码（12位以上）。',
      '登录时输入我们通过邮件发送的6位验证码（两步验证）。选择“记住此设备”的设备30天内无需输入。也可以使用身份验证应用（Google Authenticator 等）。',
      'Amano 株式会社会寄来订购单。',
    ],
    note: (until) => `此链接有效期至${until}，仅可使用一次。过期后，请在登录页面的“忘记密码”中设置。`,
  },
};

/** Invitation email with the one-time link. d: { name, url, until } (until: end of the 7 days, JST text) */
export function partnerInviteMail(lang, d) {
  const t = INV[lang] || INV.ja;
  const sign = SIGN[lang] || SIGN.ja;
  const hello = (T[lang] || T.ja).hello(d.name);
  const text = [hello, '', t.intro, '', `${t.button}: ${d.url}`, '', t.stepsTitle, ...t.steps.map((x, i) => `${i + 1}. ${x}`), '', t.note(d.until), '', '――――――――――', ...sign].join('\n');
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.7;color:#1d2733">
<p>${esc(hello)}</p>
<p>${esc(t.intro)}</p>
<p><a href="${esc(d.url)}" style="display:inline-block;background:#f47521;color:#1d2733;font-weight:700;text-decoration:none;padding:12px 24px;border-radius:10px">${esc(t.button)}</a></p>
<p style="margin-bottom:4px"><strong>${esc(t.stepsTitle)}</strong></p>
<ol style="margin-top:0">${t.steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
<p style="color:#5b6472;font-size:13px">${esc(t.note(d.until))}</p>
<p style="color:#5b6472;font-size:13px;border-top:1px solid #e3e7ed;padding-top:8px">${sign.map(esc).join('<br>')}</p>
</div>`;
  return { subject: t.subject, text, html };
}
