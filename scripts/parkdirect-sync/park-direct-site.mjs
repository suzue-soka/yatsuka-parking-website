// The Park Direct management site (https://mgt.park-direct.jp), as seen on 2026-12-02:
// - /login: ID (#username), パスワード (#password), button "ログイン". Opening any /manage/ page while
//   logged out goes to /login.
// - 顧客リスト出力 (customer list export): the screens after login have not been recorded yet. They are
//   recorded with the owner at the first setup; until then exportCustomerList() stops with a clear error.
const BASE = 'https://mgt.park-direct.jp';

/** pd: { loginId, password }. */
export async function login(page, pd) {
  await page.goto(`${BASE}/login`);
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

/** Returns the 顧客リスト出力 CSV as a Buffer, unchanged. */
export async function exportCustomerList(page) {
  void page;
  throw new Error('Park Direct: the 顧客リスト出力 steps are not recorded yet (first setup with the owner)');
}
