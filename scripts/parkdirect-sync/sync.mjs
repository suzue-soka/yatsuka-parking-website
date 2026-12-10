// Office PC job (Windows Task Scheduler, every 15 minutes): asks the website whether a Park Direct
// email about a new contract or a cancellation is pending (/api/parkdirect/pending). Only then it
// logs in to Park Direct, downloads the 顧客リスト出力 (customer list export), keeps a copy, and
// sends it to /api/parkdirect/ingest, which updates the monthly cars list and marks the emails synced.
// When nothing is pending, Park Direct is not contacted (owner, 2026-12-02).
// A 「新着の既契約の切替がありました」 email (kind 'switch', owner 2026-12-10) is not in that export: for
// each one the job opens the contract page linked in the email and sends its text to
// /api/parkdirect/switch instead.
//
// It also asks /api/parkdirect/remittance which monthly 送金明細 (transfer detail) files the website
// does not have yet; those are downloaded from 送金明細ファイル一覧 and sent to the same address
// (owner, 2026-12-06). For this alone Park Direct is contacted at most once a day.
//
// Settings: %LOCALAPPDATA%\yatsuka-parkdirect\config.json (written by setup.ps1). Secrets (Park Direct
// password, sync secret) are stored encrypted with Windows DPAPI for the Windows user running the task.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { login, exportCustomerList, downloadRemittances, contractPageText } from './park-direct-site.mjs';

const HOME = join(process.env.LOCALAPPDATA || '.', 'yatsuka-parkdirect');
const LOG = join(HOME, 'sync.log');
const LOCK = join(HOME, 'running.lock');
const REMIT_TRIED = join(HOME, 'remittance-tried.txt'); // Japan date of the last download attempt
// After a failed Park Direct login no new login is tried for this long, so a wrong password or a
// changed login page cannot cause a login attempt every 15 minutes (owner, 2026-12-06).
const LOGIN_FAILED = join(HOME, 'login-failed.txt'); // time (ms) of the last failed login
const LOGIN_WAIT_HOURS = 6;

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

    // Monthly transfer files the website is missing; tried once a day (Japan time).
    const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    let wanted = [];
    const triedToday = existsSync(REMIT_TRIED) && readFileSync(REMIT_TRIED, 'utf8').trim() === today;
    if (!triedToday) {
      const rr = await fetch(`${site}/api/parkdirect/remittance`, { headers: auth });
      if (rr.status === 200) ({ wanted } = await rr.json());
      else log(`remittance: HTTP ${rr.status} ${(await rr.text()).slice(0, 200)} (transfer files skipped)`);
    }
    if (!pending.length && !wanted.length) return; // nothing to do: Park Direct is not contacted
    if (existsSync(LOGIN_FAILED)) {
      const failedAt = Number(readFileSync(LOGIN_FAILED, 'utf8').trim()) || 0;
      const waitMs = LOGIN_WAIT_HOURS * 3600 * 1000 - (Date.now() - failedAt);
      if (waitMs > 0) {
        // One line per hour at most, so the log shows why nothing happens without filling up.
        if (new Date().getMinutes() < 15) log(`waiting: the last Park Direct login failed; next try in ${Math.ceil(waitMs / 60000)} min (delete login-failed.txt to try now)`);
        return;
      }
    }
    // Counted as today's try before the login, so a failed login is not repeated for the transfer files.
    if (wanted.length) writeFileSync(REMIT_TRIED, today);
    if (pending.length) log(`pending: ${pending.map((p) => `#${p.id} ${p.kind} 区画${p.space_no ?? '?'}`).join(', ')}`);
    if (wanted.length) log(`transfer files wanted: ${wanted.join(', ')}`);

    const pd = { loginId: cfg.parkDirect.loginId, loginUrl: cfg.parkDirect.loginUrl, password: unprotect(cfg.parkDirect.passwordEncrypted) };
    const keepDir = join(HOME, 'csv');
    mkdirSync(keepDir, { recursive: true });
    const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
    const browser = await chromium.launch({ headless: true });
    const listNotices = pending.filter((p) => p.kind !== 'switch');
    const switchNotices = pending.filter((p) => p.kind === 'switch');
    const switchPages = [];
    let customers = null;
    let remit = null;
    let remitError = null;
    try {
      const context = await browser.newContext({ acceptDownloads: true, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
      const page = await context.newPage();
      page.setDefaultTimeout(60_000);
      try {
        await login(page, pd);
      } catch (e) {
        await page.fill('#password', '').catch(() => {}); // the field shows the password as text (owner, 2026-12-03)
        await page.screenshot({ path: join(HOME, 'login-error.png'), fullPage: true }).catch(() => {});
        writeFileSync(LOGIN_FAILED, String(Date.now()));
        log(`Park Direct login failed; no new login for ${LOGIN_WAIT_HOURS} hours`);
        throw e;
      }
      rmSync(LOGIN_FAILED, { force: true });
      if (listNotices.length) customers = await exportCustomerList(page);
      for (const n of switchNotices) {
        try {
          switchPages.push({ id: n.id, url: n.detail_url, text: await contractPageText(page, n.detail_url) });
        } catch (e) {
          log(`switch #${n.id}: contract page not read: ${e.message}`);
          await page.screenshot({ path: join(HOME, `switch-${n.id}-error.png`), fullPage: true }).catch(() => {});
        }
      }
      if (wanted.length) {
        try {
          remit = await downloadRemittances(page, wanted);
        } catch (e) {
          // The customer list must still be sent, so this error is reported after it.
          remitError = e;
          await page.screenshot({ path: join(HOME, 'remittance-error.png'), fullPage: true }).catch(() => {});
        }
      }
    } finally {
      await browser.close();
    }
    if (customers) {
      const { bytes, fileName } = customers;
      writeFileSync(join(keepDir, `${stamp()}_${fileName}`), bytes);
      const up = await fetch(`${site}/api/parkdirect/ingest`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'text/csv', 'X-File-Name': encodeURIComponent(fileName), 'X-Notice-Ids': listNotices.map((p) => p.id).join(',') },
        body: bytes,
      });
      log(`${bytes.length} bytes -> HTTP ${up.status} ${(await up.text()).slice(0, 500)}`);
    }
    for (const sp of switchPages) {
      writeFileSync(join(keepDir, `${stamp()}_switch-${sp.id}.txt`), sp.text);
      const up = await fetch(`${site}/api/parkdirect/switch`, {
        method: 'POST',
        headers: { ...auth, 'Content-Type': 'application/json' },
        body: JSON.stringify({ noticeId: sp.id, url: sp.url, text: sp.text }),
      });
      log(`switch #${sp.id} -> HTTP ${up.status} ${(await up.text()).slice(0, 300)}`);
    }
    if (remit) {
      const remitDir = join(HOME, 'remittance');
      mkdirSync(remitDir, { recursive: true });
      for (const f of remit.files) {
        writeFileSync(join(remitDir, f.fileName), f.bytes);
        const up = await fetch(`${site}/api/parkdirect/remittance`, {
          method: 'POST',
          headers: { ...auth, 'Content-Type': 'application/octet-stream', 'X-File-Name': encodeURIComponent(f.fileName) },
          body: f.bytes,
        });
        log(`transfer file ${f.month}: ${f.bytes.length} bytes -> HTTP ${up.status} ${(await up.text()).slice(0, 300)}`);
      }
      if (remit.missing.length) log(`transfer files not on Park Direct yet: ${remit.missing.join(', ')} (next try tomorrow)`);
    }
    if (remitError) throw remitError;
  } catch (e) {
    log(`ERROR ${e.stack || e.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(LOCK, { force: true });
  }
}

main();
