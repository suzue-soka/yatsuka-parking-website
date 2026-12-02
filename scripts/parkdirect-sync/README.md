# Park Direct sync (office PC + Gmail)

Keeps the monthly cars list (`/admin/monthly`) in step with Park Direct, only when Park Direct sends an
email about a new contract, a cancellation request, a completed cancellation or a contract
cancellation (owner, 2026-12-02). The emails hold no plate number, so the PC downloads Park Direct's
顧客リスト出力 (customer list export), which the site already reads (`lib/parkdirect-customers.js`).

1. `scripts/gmail-forward/Code.gs`, the combined Google Apps Script in suzue.soka@gmail.com, sends each
   Park Direct email to `/api/parkdirect/notify` every 5 minutes (once the script property
   PARKDIRECT_SYNC_SECRET is set). The site keeps the four kinds above as
   pending notices (`lib/parkdirect-mail.js`, table `parkdirect_notices`).
2. This job (Task Scheduler, every 15 minutes) asks `/api/parkdirect/pending`. When nothing is pending
   it stops there and Park Direct is not contacted. Otherwise it logs in to Park Direct, downloads the
   customer list, keeps a copy in `%LOCALAPPDATA%\yatsuka-parkdirect\csv`, and sends it to
   `/api/parkdirect/ingest`, which applies it like the upload on `/admin/monthly` and marks the
   notices synced. If anything fails the notices stay pending and the next run tries again.

Status: the Park Direct login screen is known (`park-direct-site.mjs`); the 顧客リスト出力 steps are
recorded with the owner at the first setup. Not yet run end to end.

Setup (once): run the migration `20261202000800_parkdirect_notices.sql`, set `PARKDIRECT_SYNC_SECRET`
in Vercel, add the same value as the script property PARKDIRECT_SYNC_SECRET of the combined Apps Script, then
on the PC:

    powershell -ExecutionPolicy Bypass -File setup.ps1

The Park Direct password and the secret are typed by the owner and stored encrypted (Windows DPAPI).
Log: `%LOCALAPPDATA%\yatsuka-parkdirect\sync.log`.
