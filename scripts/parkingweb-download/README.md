# Parking Web automatic download (office PC)

Runs on the office PC (Suzue Co. Desktop) by Windows Task Scheduler at 01:00, 07:00, 13:00 and 19:00. Each run logs in to Parking Web
with Suzue's own ID, downloads the 掛売割引利用明細 (credit-sale discount detail) CSV for the last 72 hours (from the 1st of
each month: the whole previous month up to now, until the site reports that month's invoices), keeps a copy in `%LOCALAPPDATA%\yatsuka-parkingweb\csv`, and sends each
file to `/api/parkingweb/ingest`. The site imports it exactly like an upload at `/admin/import`;
a file identical to one already imported is skipped.

Status: `parkingweb-site.mjs` follows the screens seen on 2026-12-02 (login at
https://parkingweb.jp/analyze/login.html, 帳票・明細 > 掛売割引利用明細, 割引毎の精算単位, CSV出力).
Login and download tested on the office PC on 2026-12-02; the CSV parser still reads the old format only.

Setup (once): set `PARKINGWEB_INGEST_SECRET` in Vercel, then on the PC:

    powershell -ExecutionPolicy Bypass -File setup.ps1

The Parking Web password and the ingest secret are typed by the owner at the prompt and stored
encrypted (Windows DPAPI) for that Windows user only. Log: `%LOCALAPPDATA%\yatsuka-parkingweb\download.log`.

Helpers (double-click or run from PowerShell in this folder; each runs PowerShell with `-ExecutionPolicy Bypass`):

- `crear-secreto.bat`: makes a random 64-character secret and copies it to the clipboard, to paste into
  Vercel and at the setup prompt.
- `instalar.bat`: runs `setup.ps1`.
- `cambiar-datos.bat`: asks again only for the Parking Web user ID, staff ID and password (keeps the URL
  and the ingest secret).
- `probar-descarga.bat`: runs one download now and shows the result.
- `registrar-tarea.bat`: registers (or re-registers) only the scheduled task.
- `guardar-secreto.bat`: saves the ingest secret from the clipboard (copied when it is created or changed
  in Vercel), shows only its length and first and last 4 characters, then clears the clipboard.

Windows PowerShell blocks `npx.ps1`/`npm.ps1` under the default execution policy, so the scripts call
`npm.cmd`/`npx.cmd`. Windows PowerShell 5.1 writes `config.json` with a UTF-8 BOM; `download.mjs` strips it.
On 2026-12-02 the 割引毎の精算単位 radio button was not visible on the page, so it is selected by script.
