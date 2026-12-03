// Manual check of the Park Direct login with the ID and password saved by setup.ps1 (owner runs it
// on the office PC: node test-login.mjs). Opens a visible browser, logs in, and says whether it worked.
// On failure it saves login-test.png in %LOCALAPPDATA%\yatsuka-parkdirect (the password field is cleared first: it shows the password as text).
// Nothing is downloaded and the website is not contacted.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { login } from './park-direct-site.mjs';

const HOME = join(process.env.LOCALAPPDATA || '.', 'yatsuka-parkdirect');
const cfg = JSON.parse(readFileSync(join(HOME, 'config.json'), 'utf8').replace(/^﻿/, ''));
const ps = `$s = ConvertTo-SecureString '${cfg.parkDirect.passwordEncrypted.replace(/'/g, "''")}'; ` +
  `[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))`;
const password = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' }).replace(/\r?\n$/, '');

console.log(`Park Direct ID saved on this PC: ${cfg.parkDirect.loginId}`);
console.log(`Login URL saved: ${cfg.parkDirect.loginUrl || '(none)'}`);
console.log(`Password saved: ${password.length} characters`);
const browser = await chromium.launch({ headless: false });
const page = await browser.newPage({ locale: 'ja-JP' });
page.setDefaultTimeout(60_000);
try {
  await login(page, { loginId: cfg.parkDirect.loginId, loginUrl: cfg.parkDirect.loginUrl, password });
  console.log('LOGIN OK');
  await page.waitForTimeout(5000);
} catch (e) {
  const shot = join(HOME, 'login-test.png');
  await page.fill('#password', '').catch(() => {}); // the field shows the password as text (owner, 2026-12-03)
  await page.screenshot({ path: shot, fullPage: true }).catch(() => {});
  console.log(`LOGIN FAILED: ${e.message}`);
  console.log(`Screenshot: ${shot}`);
} finally {
  await browser.close();
}
