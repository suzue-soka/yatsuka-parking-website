// Office PC job (Windows Task Scheduler, every 15 minutes): asks the website whether a Park Direct
// email about a new contract or a cancellation is pending (/api/parkdirect/pending). Only then it
// logs in to Park Direct, downloads the 顧客リスト出力 (customer list export), keeps a copy, and
// sends it to /api/parkdirect/ingest, which updates the monthly cars list and marks the emails synced.
// When nothing is pending, Park Direct is not contacted (owner, 2026-12-02).
// A 「新着の既契約の切替がありました」 email (kind 'switch', owner 2026-12-10) is not in that export: for
// each one the job opens the contract page linked in the email and sends its text to
// /api/parkdirect/switch instead.
//
// Daily check (owner, 2026-12-23 "+++"): once a day from 06:00 JST, and whenever a contract or cancellation email
// is pending, the job reads the 利用顧客 (customers) tab, which
// decides who is active, and downloads one 顧客リスト出力 with 申込 ticked (switched customers are in it only as
// 申込者 rows). Both go to /api/parkdirect/daily (lib/parkdirect-daily.js). If the run cannot finish, the site is
// told and emails admin@; the list is then left as it was. The daily check is tried once a day; when the site gives
// no answer to the data, it is tried once more at the next start (owner, 2026-12-24).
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
import { login, exportCustomerList, readActiveList, downloadRemittances, contractPageText } from './park-direct-site.mjs';

const HOME = join(process.env.LOCALAPPDATA || '.', 'yatsuka-parkdirect');
const LOG = join(HOME, 'sync.log');
const LOCK = join(HOME, 'running.lock');
const REMIT_TRIED = join(HOME, 'remittance-tried.txt'); // Japan date of the last download attempt
// After a failed Park Direct login no new login is tried for this long, so a wrong password or a
// changed login page cannot cause a login attempt every 15 minutes (owner, 2026-12-06).
const LOGIN_FAILED = join(HOME, 'login-failed.txt'); // time (ms) of the last failed login
const LOGIN_WAIT_HOURS = 6;
const DAILY_TRIED = join(HOME, 'daily-tried.txt'); // Japan date of the last daily check
const DAILY_RETRIED = join(HOME, 'daily-retried.txt'); // Japan date of the last second try
const DAILY_HOUR = 6; // 06:00 JST (owner, 2026-12-23)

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

/** Tell the site that the full read could not finish; the site records it and emails admin@. Never throws. */
async function report(site, auth, body) {
  try {
    const r = await fetch(`${site}/api/parkdirect/daily`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    log(`failure reported -> HTTP ${r.status}`);
  } catch (e) {
    log(`failure not reported: ${e.message}`);
  }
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
    const jstHour = new Date(Date.now() + 9 * 3600 * 1000).getUTCHours();
    const dailyDue = jstHour >= DAILY_HOUR && !(existsSync(DAILY_TRIED) && readFileSync(DAILY_TRIED, 'utf8').trim() === today);
    const listNotices = pending.filter((p) => p.kind !== 'switch');
    const fullRead = dailyDue || listNotices.length > 0;
    const runKind = dailyDue ? 'daily' : 'notice';
    if (!pending.length && !wanted.length && !fullRead) return; // nothing to do: Park Direct is not contacted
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
    if (dailyDue) writeFileSync(DAILY_TRIED, today);
    if (fullRead) log(`full read (${runKind})`);
    if (pending.length) log(`pending: ${pending.map((p) => `#${p.id} ${p.kind} 区画${p.space_no ?? '?'}`).join(', ')}`);
    if (wanted.length) log(`transfer files wanted: ${wanted.join(', ')}`);

    const pd = { loginId: cfg.parkDirect.loginId, loginUrl: cfg.parkDirect.loginUrl, password: unprotect(cfg.parkDirect.passwordEncrypted) };
    const keepDir = join(HOME, 'csv');
    mkdirSync(keepDir, { recursive: true });
    const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');
    const browser = await chromium.launch({ headless: true });
    const switchNotices = pending.filter((p) => p.kind === 'switch');
    const switchPages = [];
    let customers = null;
    let active = null;
    let fullError = null; // { stage, error } reported to the site after the browser closes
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
        if (fullRead) await report(site, auth, { ok: false, kind: runKind, stage: 'login', error: e.message });
        throw e;
      }
      rmSync(LOGIN_FAILED, { force: true });
      if (fullRead) {
        try {
          active = await readActiveList(page);
          log(`利用顧客: ${active.rows.length} of ${active.shownTotal} rows`);
        } catch (e) {
          fullError = { stage: 'list', error: e.message };
        }
        if (!fullError) {
          try {
            customers = await exportCustomerList(page, new Date(), { withApplications: true });
          } catch (e) {
            fullError = { stage: 'export', error: e.message };
          }
        }
      }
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
    if (fullError) {
      log(`full read stopped (${fullError.stage}): ${fullError.error}`);
      await report(site, auth, { ok: false, kind: runKind, ...fullError });
    } else if (customers && active) {
      const { bytes, fileName } = customers;
      writeFileSync(join(keepDir, `${stamp()}_${fileName}`), bytes);
      try {
        const up = await fetch(`${site}/api/parkdirect/daily`, {
          method: 'POST',
          headers: { ...auth, 'Content-Type': 'application/json' },
          body: JSON.stringify({ ok: true, kind: runKind, fileName, csvBase64: bytes.toString('base64'), active, noticeIds: listNotices.map((p) => p.id) }),
        });
        log(`daily ${active.rows.length} rows + ${bytes.length} bytes -> HTTP ${up.status} ${(await up.text()).slice(0, 500)}`);
      } catch (e) {
        // No answer from the site: the next start of the job (15 minutes later) does the daily check again, once a day.
        if (runKind === 'daily') {
          if (existsSync(DAILY_RETRIED) && readFileSync(DAILY_RETRIED, 'utf8').trim() === today) {
            log('no answer from the site to the second try: the next daily check is tomorrow');
          } else {
            writeFileSync(DAILY_RETRIED, today);
            rmSync(DAILY_TRIED, { force: true });
            log('no answer from the site: the daily check is tried again at the next start');
          }
        }
        throw e;
      }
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
