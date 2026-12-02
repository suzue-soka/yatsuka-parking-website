# Parking Web automatic download (office PC)

Runs on the office PC (Suzue Co. Desktop) by Windows Task Scheduler at 01:00, 07:00, 13:00 and 19:00. Each run logs in to Parking Web
with Suzue's own ID, downloads the 掛売割引利用明細 (credit-sale discount detail) CSV for the last 72 hours (from the 1st of
each month: the whole previous month up to now, until the site reports that month's invoices), keeps a copy in `%LOCALAPPDATA%\yatsuka-parkingweb\csv`, and sends each
file to `/api/parkingweb/ingest`. The site imports it exactly like an upload at `/admin/import`;
a file identical to one already imported is skipped.

Status: `parkingweb-site.mjs` follows the screens seen on 2026-12-02 (login at
https://parkingweb.jp/analyze/login.html, 帳票・明細 > 掛売割引利用明細, 割引毎の精算単位, CSV出力).
Not yet run end to end; the CSV parser still reads the old format only.

Setup (once): set `PARKINGWEB_INGEST_SECRET` in Vercel, then on the PC:

    powershell -ExecutionPolicy Bypass -File setup.ps1

The Parking Web password and the ingest secret are typed by the owner at the prompt and stored
encrypted (Windows DPAPI) for that Windows user only. Log: `%LOCALAPPDATA%\yatsuka-parkingweb\download.log`.
