// Office PC job (Windows Task Scheduler): log in to Parking Web with Suzue's own ID, download the
// 掛売割引利用明細 CSV (period: see periods.mjs), keep a copy, and POST each file to
// https://<site>/api/parkingweb/ingest, which imports it like an admin upload.
//
// Settings: %LOCALAPPDATA%\yatsuka-parkingweb\config.json (written by setup.ps1).
// Secrets (Parking Web password, ingest secret) are stored encrypted with Windows DPAPI for the
// Windows user that runs the task; they are never in this folder or in the repository.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { login, downloadReport, logout } from './parkingweb-site.mjs';
import { period, invoicesExist } from './periods.mjs';

const HOME = join(process.env.LOCALAPPDATA || '.', 'yatsuka-parkingweb');
const LOG = join(HOME, 'download.log');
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

async function send(cfg, secret, bytes, fileName) {
  const res = await fetch(`${cfg.siteUrl.replace(/\/$/, '')}/api/parkingweb/ingest`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'text/csv', 'X-File-Name': encodeURIComponent(fileName) },
    body: bytes,
  });
  const text = await res.text();
  return { status: res.status, body: text };
}

async function main() {
  mkdirSync(HOME, { recursive: true });
  // One run at a time; a lock older than 30 minutes is left over from a crash or restart.
  if (existsSync(LOCK) && Date.now() - statSync(LOCK).mtimeMs < 30 * 60 * 1000) {
    log('skip: previous run still active');
    return;
  }
  writeFileSync(LOCK, String(process.pid));
  try {
    const cfg = JSON.parse(readFileSync(join(HOME, 'config.json'), 'utf8').replace(/^\uFEFF/, '')); // Windows PowerShell writes UTF-8 with a BOM
    const pw = { ...cfg.parkingWeb, password: unprotect(cfg.parkingWeb.passwordEncrypted) };
    const ingestSecret = unprotect(cfg.ingestSecretEncrypted).trim();
    const keepDir = join(HOME, 'csv');
    mkdirSync(keepDir, { recursive: true });

    const browser = await chromium.launch({ headless: true });
    try {
      const context = await browser.newContext({ acceptDownloads: true, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
      const page = await context.newPage();
      page.setDefaultTimeout(60_000);
      await login(page, pw);
      const statePath = join(HOME, 'state.json');
      const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : { invoicedMonths: [] };
      const p = period(new Date(), state.invoicedMonths);
      const bytes = await downloadReport(page, p);
      const fileName = `${p.from.replace(/[-:T]/g, '')}_${p.to.replace(/[-:T]/g, '')}_掛売割引利用明細.csv`;
      writeFileSync(join(keepDir, `${new Date().toISOString().replace(/[:.]/g, '-')}_${fileName}`), bytes);
      const r = await send(cfg, ingestSecret, bytes, fileName);
      log(`${p.from}..${p.to}${p.fullMonth ? ` (full ${p.fullMonth})` : ''}: ${bytes.length} bytes -> HTTP ${r.status} ${r.body.slice(0, 500)}`);
      // Back to the 72-hour window once the site reports the previous month's invoices.
      let billing = null;
      try { billing = JSON.parse(r.body).billing; } catch {}
      if (p.fullMonth && invoicesExist(billing)) {
        state.invoicedMonths = [...state.invoicedMonths, p.fullMonth].slice(-24);
        writeFileSync(statePath, JSON.stringify(state));
        log(`invoices for ${p.fullMonth} exist: back to the last 3 days`);
      }
      await logout(page);
    } finally {
      await browser.close();
    }
  } catch (e) {
    log(`ERROR ${e.stack || e.message}`);
    process.exitCode = 1;
  } finally {
    rmSync(LOCK, { force: true });
  }
}

main();
