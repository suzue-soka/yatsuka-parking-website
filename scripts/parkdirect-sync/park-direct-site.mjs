// The Park Direct management site (https://mgt.park-direct.jp), as seen on 2026-12-02:
// - /login: ID (#username), パスワード (#password), button "ログイン". Opening any /manage/ page while
//   logged out goes to /login.
// - 申込・契約管理 (sidebar link) → button 顧客リスト出力 opens a dialog: 期間 from/to text fields
//   (YYYY/MM/DD, at most 12 months), checkboxes 申込 / 契約 / 解約申請 / 解約完了, button 出力する. The
//   file comes as a download named 顧客リスト_<from>_<to>.csv (UTF-8 with BOM, 138 columns), from
//   POST https://api.park-direct.jp/api/admin/export_csv/. A customer is in the file only when the
//   ticked event falls in the period; 契約 lists new contracts only (切替顧客 are in 切替者リスト出力).
//   Checked by hand on 2026-12-02 with 2025/12/03-2026/12/02 and 契約 + 解約申請 + 解約完了: 34 契約者,
//   2 解約申請者, 2 解約者 rows, the same 34 contracts as the owner's file of 2026-12-01.
const BASE = 'https://mgt.park-direct.jp';

/**
 * Visible text of one contract page (/manage/detail_contract?contract_id=N, title 顧客情報), for a
 * 「新着の既契約の切替がありました」 email (owner, 2026-12-10). The website reads it
 * (lib/parkdirect-switch.js). Only links to this site are opened.
 */
export async function contractPageText(page, url) {
  if (!/^https:\/\/mgt\.park-direct\.jp\/manage\/detail_contract\?contract_id=\d+$/.test(url || '')) {
    throw new Error(`Park Direct: not a contract page link: ${url}`);
  }
  await page.goto(url);
  // The page draws its content after loading; 車情報 (car section) is near the end.
  await page.getByText('車情報', { exact: true }).first().waitFor({ timeout: 60_000 });
  return page.evaluate(() => document.body.innerText);
}

/**
 * pd: { loginId, password, loginUrl }. loginUrl is the company's own login page,
 * https://mgt.park-direct.jp/<hashCode>/login: the plain /login sends client_id null and Park Direct
 * answers 「ログインURL、IDまたはパスワードが正しくありません」 (seen 2026-12-03). Kept in config.json, not
 * in this public repository.
 */
export async function login(page, pd) {
  if (!pd.loginUrl) throw new Error('Park Direct login URL missing in config.json (parkDirect.loginUrl)');
  await page.goto(pd.loginUrl);
  await page.locator('#username').waitFor();
  await page.fill('#username', pd.loginId);
  await page.fill('#password', pd.password);
  await Promise.all([
    page.waitForURL((u) => !/\/login/.test(u.pathname), { timeout: 60_000 }),
    page.click('button[type=submit]:has-text("ログイン")'),
  ]).catch(() => {
    throw new Error('Park Direct login failed (still on the login page)');
  });
}

const ymd = (d) => new Date(d.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10).replaceAll('-', '/');

/** Period of each export: the last 12 months up to today (Japan time), the longest Park Direct allows. */
export function exportPeriod(now = new Date()) {
  const to = ymd(now);
  const [y, m, d] = to.split('/').map(Number);
  const from = new Date(Date.UTC(y - 1, m - 1, d + 1) - 9 * 3600 * 1000);
  return { from: ymd(from), to };
}

/** Returns the 顧客リスト出力 CSV as a Buffer, unchanged. */
export async function exportCustomerList(page, now = new Date()) {
  const { from, to } = exportPeriod(now);
  await page.click('a:has-text("申込・契約管理")');
  await page.locator('button:has-text("顧客リスト出力")').first().click();
  const dialog = page.locator('[role=dialog]').filter({ hasText: '対象顧客一覧' });
  await dialog.waitFor();
  const dates = dialog.locator('input[type=text]');
  await dates.nth(0).fill(from);
  await dates.nth(1).fill(to);
  for (const name of ['契約', '解約申請', '解約完了']) {
    // The checkbox input itself is hidden (styled box), so click its label (office PC run, 2026-12-03).
    const label = dialog.locator('label').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) });
    const box = label.locator('input[type=checkbox]');
    if (!(await box.isChecked())) await label.click();
    if (!(await box.isChecked())) throw new Error(`Park Direct: checkbox ${name} not ticked`);
  }
  const got = [await dates.nth(0).inputValue(), await dates.nth(1).inputValue()];
  if (got[0] !== from || got[1] !== to) throw new Error(`Park Direct: period not set (${got.join('-')})`);
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 120_000 }),
    dialog.locator('button:has-text("出力する")').click(),
  ]);
  const path = await download.path();
  const { readFileSync } = await import('node:fs');
  return { bytes: readFileSync(path), fileName: download.suggestedFilename() };
}

// 送金明細ファイル一覧 (sidebar link, page /manage/remittance_report_file_list), as seen on 2026-12-06:
// one line per month with the file name ParkDirect送金明細_YYYY年M月決済分_<会社>_<駐車場>.xlsx and a
// ダウンロード control. The file of month M is issued on the last day of M.
export const remittanceFileKey = (ym) => `ParkDirect送金明細_${Number(ym.slice(0, 4))}年${Number(ym.slice(5))}月決済分`;

/**
 * Downloads the 送金明細 file of each month in `months` ('YYYY-MM'). A month whose line is not on the
 * page (Park Direct has not issued it yet) is returned in `missing`, not an error.
 * Returns { files: [{ month, bytes, fileName }], missing: [month] }.
 */
export async function downloadRemittances(page, months) {
  const { readFileSync } = await import('node:fs');
  await page.click('a:has-text("送金明細ファイル一覧")');
  await page.waitForURL(/remittance_report_file_list/);
  // Wait for the list itself: the page's introduction also contains the word ダウンロード, and on
  // 2026-12-06 waiting for that word returned before the lines were drawn, so every month looked
  // missing. A file name is on the page only once the list is there.
  await page.getByText('ParkDirect送金明細_').first().waitFor({ timeout: 30_000 }).catch(() => {});
  const files = [];
  const missing = [];
  for (const month of months) {
    const key = remittanceFileKey(month);
    // The innermost element that holds both this file's name and a ダウンロード control is its line.
    const line = page.locator('tr, li, div').filter({ hasText: key }).filter({ has: page.getByText('ダウンロード', { exact: true }) }).last();
    if (!(await line.count())) {
      missing.push(month);
      continue;
    }
    const controls = line.getByText('ダウンロード', { exact: true });
    if ((await controls.count()) !== 1) throw new Error(`Park Direct: ${await controls.count()} ダウンロード controls found for ${key}`);
    const [download] = await Promise.all([page.waitForEvent('download', { timeout: 120_000 }), controls.click()]);
    const fileName = download.suggestedFilename();
    if (!fileName.includes(key)) throw new Error(`Park Direct: asked for ${key}, got ${fileName}`);
    files.push({ month, bytes: readFileSync(await download.path()), fileName });
  }
  return { files, missing };
}
