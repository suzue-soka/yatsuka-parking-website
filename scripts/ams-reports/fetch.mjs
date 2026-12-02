// Office PC job (Windows Task Scheduler, 07:00 and 19:00) — owner, 2026-12-02.
// Asks the website which AMS reports still need their HENNGE file, opens each link, presses
// 認証コードを送信, waits for the code (the Gmail script passes the code email to the website), enters it,
// downloads the text file (Shift_JIS) and sends its text to /api/ams/personal. The file is not kept.
//
// Settings: %LOCALAPPDATA%\yatsuka-ams\config.json (siteUrl, ingestSecretEncrypted), written by
// guardar-clave.bat. Log: %LOCALAPPDATA%\yatsuka-ams\fetch.log.
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, appendFileSync, existsSync, statSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const HOME = join(process.env.LOCALAPPDATA || '.', 'yatsuka-ams');
const LOG = join(HOME, 'fetch.log');
const LOCK = join(HOME, 'running.lock');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function log(msg) {
  const line = `${new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Tokyo' })} ${msg}`;
  console.log(line);
  appendFileSync(LOG, line + '\n');
}

function unprotect(encrypted) {
  const ps = `$s = ConvertTo-SecureString '${encrypted.replace(/'/g, "''")}'; ` +
    `[Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))`;
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8' }).replace(/\r?\n$/, '');
}

function api(cfg, secret) {
  const base = cfg.siteUrl.replace(/\/$/, '');
  return async (path, init = {}) => {
    const res = await fetch(base + path, {
      ...init,
      headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    });
    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch {}
    return { status: res.status, json, text };
  };
}

/** Waits up to 10 minutes (the code's validity) for the code the Gmail script passed to the website. */
async function waitForCode(call, since) {
  for (let i = 0; i < 40; i++) {
    await sleep(15_000);
    const r = await call(`/api/ams/hennge-code?since=${encodeURIComponent(since)}`);
    if (r.status === 200 && r.json?.code) return r.json.code;
    if (r.status !== 204) throw new Error(`hennge-code HTTP ${r.status} ${r.text.slice(0, 200)}`);
  }
  throw new Error('no verification code within 10 minutes');
}

/**
 * The file's layout with no personal data, for the PC log only (owner's OK, 2026-12-02): the label before
 * the first colon is kept when it is short, every other letter becomes ○ and every digit 9.
 */
function maskedLayout(text) {
  const mask = (v) => v.replace(/[0-9０-９]/g, '9').replace(/[^\s9:：\-－〒()（）\/・,、.。]/g, '○');
  return String(text).replace(/\r/g, '').split('\n').map((line) => {
    const m = line.match(/^([^:：]{1,15})([:：])(.*)$/);
    return m ? m[1] + m[2] + mask(m[3]) : mask(line);
  }).join('\n');
}

async function fetchOne(page, call, c) {
  await page.goto(c.url, { waitUntil: 'networkidle' });
  const send = page.getByRole('button', { name: '認証コードを送信' });
  if (!(await send.count())) throw new Error('no 認証コードを送信 button (link expired?)');
  const since = new Date().toISOString();
  await send.click();
  const code = await waitForCode(call, since);
  const input = page.locator('input:not([type=hidden]):not([type=checkbox]):not([type=radio])').first();
  await input.waitFor({ state: 'visible' });
  await input.fill(code);
  const confirm = page.getByRole('button', { name: /^(認証|確認|次へ|送信|OK)/ }).filter({ hasNotText: '認証コードを送信' });
  if (await confirm.count()) await confirm.first().click();
  else await input.press('Enter');
  const dl = page.getByRole('button', { name: /ダウンロード/ }).or(page.getByRole('link', { name: /ダウンロード/ }));
  await dl.first().waitFor({ state: 'visible' });
  const [download] = await Promise.all([page.waitForEvent('download'), dl.first().click()]);
  const path = await download.path();
  const bytes = readFileSync(path);
  const name = download.suggestedFilename();
  if (!/\.txt$/i.test(name)) throw new Error(`unexpected file ${name}`);
  return new TextDecoder('shift_jis').decode(bytes);
}

async function main() {
  mkdirSync(HOME, { recursive: true });
  if (existsSync(LOCK) && Date.now() - statSync(LOCK).mtimeMs < 3 * 3600 * 1000) {
    log(`another run is still working (or was closed): ${LOCK} is less than 3 hours old. Nothing done.`);
    return;
  }
  writeFileSync(LOCK, String(process.pid));
  try {
    const cfg = JSON.parse(readFileSync(join(HOME, 'config.json'), 'utf8').replace(/^﻿/, ''));
    const call = api(cfg, unprotect(cfg.ingestSecretEncrypted).trim());
    const p = await call('/api/ams/pending');
    if (p.status !== 200) return log(`pending: HTTP ${p.status} ${p.text.slice(0, 200)}`);
    const cases = p.json?.cases || [];
    log(`${cases.length} report(s) to read`);
    if (!cases.length) return;
    const browser = await chromium.launch({ headless: true });
    try {
      for (const c of cases) {
        const context = await browser.newContext({ acceptDownloads: true, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
        const page = await context.newPage();
        page.setDefaultTimeout(60_000);
        let body;
        log(`${c.receptionNo}: opening the HENNGE link and waiting for the code (up to 10 minutes)...`);
        try {
          body = { receptionNo: c.receptionNo, personalText: await fetchOne(page, call, c) };
        } catch (e) {
          await page.screenshot({ path: join(HOME, `error-${c.receptionNo}.png`), fullPage: true }).catch(() => {});
          body = { receptionNo: c.receptionNo, error: String(e.message || e).slice(0, 300) };
        } finally {
          await context.close();
        }
        if (body.personalText) log(`${c.receptionNo}: file layout (letters ○, digits 9):\n${maskedLayout(body.personalText)}`);
        const r = await call('/api/ams/personal', { method: 'POST', body: JSON.stringify(body) });
        log(`${c.receptionNo}: ${body.error ? `error ${body.error}` : 'file read'} -> HTTP ${r.status} ${r.text.slice(0, 200)}`);
      }
    } finally {
      await browser.close();
    }
  } catch (e) {
    log(`error: ${e.stack || e}`);
    process.exitCode = 1;
  } finally {
    rmSync(LOCK, { force: true });
  }
}

main();
