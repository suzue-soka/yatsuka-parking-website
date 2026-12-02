// The Parking Web screens (https://parkingweb.jp/analyze/), as seen on 2026-12-02:
// - login.html: ユーザーID (#CustomerID), 係員ID (#UserID_old), パスワード (#Password), button "ログイン".
//   A hidden DispCaptcha field exists; if a CAPTCHA is shown the job stops (it cannot solve one).
//   The page also tries an optional Amano PC-authentication program on 127.0.0.1:56049; without it
//   the login still worked from the owner's PCs.
// - 帳票・明細 > 掛売割引利用明細: 出力単位 駐車場 (#scopeParking), 出力形式 割引毎の精算単位 (#outputPaid),
//   出力期間 from/to year, month, day, hour, minute selects (up to 3 months back, at most 3 months long),
//   駐車場選択 list item "谷塚駅東口共同駐車場", then the "CSV出力" button, which opens a popup
//   (report/csvOutput.html) that downloads the file.
const PARKING = '谷塚駅東口共同駐車場';

/** pw: { url, userId, staffId, password }. */
export async function login(page, pw) {
  await page.goto(pw.url || 'https://parkingweb.jp/analyze/login.html');
  await page.locator('#CustomerID').waitFor();
  if ((await page.locator('#DispCaptcha').inputValue().catch(() => 'false')) === 'true') {
    throw new Error('Parking Web shows a CAPTCHA: log in once by hand, then the job can continue');
  }
  await page.fill('#CustomerID', pw.userId);
  await page.fill('#UserID_old', pw.staffId);
  await page.fill('#Password', pw.password);
  await Promise.all([page.waitForURL(/\/analyze\/top\.html/, { timeout: 60_000 }), page.click('button[name=btnLogin]')]).catch(async () => {
    const msg = (await page.locator('.errortxt02, .errortxt01').allInnerTexts().catch(() => [])).join(' ').trim();
    throw new Error(`Parking Web login failed${msg ? `: ${msg}` : ''}`);
  });
}

/** Split 'YYYY-MM-DDTHH:mm' into the select values Parking Web uses (no leading zeros). */
const parts = (t) => {
  const [, y, mo, d, h, mi] = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(t);
  return { year: String(+y), month: String(+mo), day: String(+d), hour: String(+h), minute: String(+mi) };
};

/**
 * Select a radio button. On the office PC (2026-12-02) #outputPaid existed but was not visible
 * (the page draws its own button over it), so a normal click timed out: then set it by script.
 */
async function pick(page, sel) {
  const el = page.locator(sel);
  if (await el.isChecked()) return;
  try {
    await el.check({ timeout: 5_000 });
  } catch {
    await el.evaluate((r) => { r.checked = true; r.dispatchEvent(new Event('click', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  if (!(await el.isChecked())) throw new Error(`Parking Web: could not select ${sel}`);
}

/** period: { from, to } as 'YYYY-MM-DDTHH:mm' JST. Returns the CSV file as a Buffer, unchanged. */
export async function downloadReport(page, period) {
  await page.click('a:text-is("帳票・明細")');
  await page.waitForURL(/\/analyze\/report\//);
  await page.click('a:text-is("掛売割引利用明細")');
  await page.waitForURL(/creditDiscountDetails/);

  await pick(page, '#scopeParking');
  await pick(page, '#outputPaid'); // 割引毎の精算単位
  for (const [side, t] of [['from', period.from], ['to', period.to]]) {
    const p = parts(t);
    // In order: the month list depends on the year, the day list on the month.
    for (const k of ['year', 'month', 'day', 'hour', 'minute']) await page.selectOption(`select[name=${side}-${k}]`, p[k]);
  }
  const term = await page.inputValue('input[name=selectTermDate]');
  const want = (t) => { const p = parts(t); return `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}`; };
  if (term !== `${want(period.from)},${want(period.to)}`) throw new Error(`Parking Web period not set: ${term}`);

  if (!(await page.inputValue('#selectParking')).includes(PARKING)) await page.click(`li:text-is("${PARKING}")`);
  if (!(await page.inputValue('#selectParking')).includes(PARKING)) throw new Error('Parking Web: car park not selected');

  // "CSV出力" opens a popup (report/csvOutput.html) and the file is downloaded from that popup.
  const context = page.context();
  const downloaded = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Parking Web: no CSV download within 120 s')), 120_000);
    const watch = (p) => p.once('download', (d) => { clearTimeout(timer); resolve({ d, p }); });
    watch(page);
    context.on('page', watch);
  });
  await page.click('button[name=btnCsvOutput]');
  const { d: download, p: from } = await downloaded;
  const path = await download.path();
  if (from !== page) await from.close().catch(() => {});
  const { readFileSync } = await import('node:fs');
  return readFileSync(path);
}

export async function logout(page) {
  await page.click('a:text-is("ログアウト")').catch(() => {});
}
