// Office PC job (Windows Task Scheduler, every 15 minutes): asks the website whether a Park Direct
// email about a new contract or a cancellation is pending (/api/parkdirect/pending). Only then it
// logs in to Park Direct, downloads the 顧客リスト出力 (customer list export), keeps a copy, and
// sends it to /api/parkdirect/ingest, which updates the monthly cars list and marks the emails synced.
// When nothing is pending, Park Direct is not contacted (owner, 2026-12-02).
//
// Settings: %LOCALAPPDATA%\yatsuka-parkdirect\config.json (written by setup.ps1). Secrets (Park Direct
// password, sync secret) are stored encrypted with Windows DPAPI for the Windows user running the task.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { login, exportCustomerList } from './park-direct-site.mjs';

const HOME = join(process.env.LOCALAPPDATA || '.', 'yatsuka-parkdirect');
const LOG = join(HOME, 'sync.log');
const LOCK = join(HOME, 'running.lock');

function log(msg) {
  const line = `${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' })} ${msg}`;
  console.log(line);
  appendFileSync(LOG, line + '\n');
}

/** Decrypt a value stored by setup.ps1 (ConvertFrom-SecureString, DPAPI, current Windows user). */
function unprotect(encrypted) {
  const ps = `$s = ConvertTo-SecureString '${encrypted.replace(/'/g, "''")}'; ` +
    `[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))`;
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' }).replace(/\r?\n$/, '');
}

async function main() {
  mkdirSync(HOME, { recursive: true });
  if (existsSync(LOCK) && Date.now() - statSync(LOCK).mtimeMs < 30 * 60 * 1000) return;
  writeFileSync(LOCK, String(process.pid));
  try {
    // Windows PowerShell 5.1 writes UTF-8 with a BOM, which JSON.parse refuses (office PC, 2026-12-03).
    const cfg = JSON.parse(readFileSync(join(HOME, 'config.json'), 'utf8').replace(/^\uFEFF/, ''));
    const site = cfg.siteUrl.replace(/\/$/, '');
    const secret = unprotect(cfg.syncSecretEncrypted);
    const auth = { Authorization: `Bearer ${secret}` };

    const res = await fetch(`${site}/api/parkdirect/pending`, { headers: auth });
    if (res.status !== 200) throw new Error(`pending: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const { pending } = await res.json();
    if (!pending.length) return; // nothing to do: Park Direct is not contacted
    log(`pending: ${pending.map((p) => `#${p.id} ${p.kind} 区画${p.space_no ?? '?'}`).join(', ')}`);

    const pd = { loginId: cfg.parkDirect.loginId, loginUrl: cfg.parkDirect.loginUrl, password: unprotect(cfg.parkDirect.passwordEncrypted) };
    const keepDir = join(HOME, 'csv');
    mkdirSync(keepDir, { recursive: true });
    const browser = await chromium.launch({ headless: true });
    let bytes;
    let fileName;
    try {
      const context = await browser.newContext({ acceptDownloads: true, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
      const page = await context.newPage();
      page.setDefaultTimeout(60_000);
      try {
        await login(page, pd);
      } catch (e) {
        await page.fill('#password', '').catch(() => {}); // the field shows the password as text (owner, 2026-12-03)
        await page.screenshot({ path: join(HOME, 'login-error.png'), fullPage: true }).catch(() => {});
        throw e;
      }
      ({ bytes, fileName } = await exportCustomerList(page));
    } finally {
      await browser.close();
    }
    writeFileSync(join(keepDir, `${new Date().toISOString().replace(/[:.]/g, '-')}_${fileName}`), bytes);
    const up = await fetch(`${site}/api/parkdirect/ingest`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'text/csv', 'X-File-Name': encodeURIComponent(fileName), 'X-Notice-Ids': pending.map((p) => p.id).join(',') },
      body: bytes,
    });
    log(`${bytes.length} bytes -> HTTP ${up.status} ${(await up.text()).slice(0, 500)}`);
  } catch (e) {
    log(`ERROR ${e.stack || e.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(LOCK, { force: true });
  }
}

main();
