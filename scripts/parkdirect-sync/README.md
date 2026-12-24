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

Daily check (owner, 2026-12-23): once a day from 06:00 JST (the first run of the 15-minute task after 6:00), and
also whenever a contract or cancellation email is pending, the job reads the 利用顧客 (customers) tab of 拠点・駐車場管理 (every current
contract, with space, 区画管理番号, plate and term) and downloads one 顧客リスト出力 with 申込 ticked. Both go to
`/api/parkdirect/daily`. The tab decides who is active; the export fills the 利用者 (user) name, フリガナ, address and phone, and 契約番号.
Customers who switched from 鈴江 are in the export only as 申込者 rows (seen 2026-12-23: 61 on the tab = 33 契約者
+ 28 switched 申込者, joined by 区画管理番号). If the tab cannot be read whole or the site refuses the data, the
list is left unchanged and admin@ gets an email; the daily check is tried once a day (`daily-tried.txt`), and once
more at the next start, 15 minutes later, when the site gives no answer to the data (`daily-retried.txt`; owner, 2026-12-24). Copy:
`csv\<time>_顧客リスト_….csv`. Needs the migration
`20261223000100_parkdirect_daily.sql` and `20261223000200_parkdirect_daily_fixes.sql`.

Monthly transfer files (owner, 2026-12-06): the same job asks `/api/parkdirect/remittance` which
送金明細 (transfer detail) files the site does not have yet (Park Direct issues the file of a month on
its last day). It downloads them from 送金明細ファイル一覧, keeps a copy in
`%LOCALAPPDATA%\yatsuka-parkdirect\remittance`, and sends each to the same address, which stores the
summary and the per-contract rows in `parkdirect_remittances` (`lib/parkdirect-remittance.js`). For
this alone Park Direct is contacted at most once a day. Needs the migration
`20261206000300_parkdirect_remittances.sql`. The page was recorded on 2026-12-06 and the November 2026
file was read by the site's parser; the download step has not yet run on the office PC.

Login attempts (owner, 2026-12-06): after a failed Park Direct login the job does not log in again
for 6 hours (`login-failed.txt` in the same folder; delete it to try at once). The transfer files
count one try a day even when the login fails.

Each export covers the last 12 months (the longest Park Direct allows) with 契約, 解約申請 and 解約完了
ticked. Contracts with no event in those 12 months are not in the file and are left unchanged.
New contracts of 切替顧客 (customers switching from 鈴江, start 2027-02-01) are not in this export;
they are in 切替者リスト出力, which has no plates.
For their 「新着の既契約の切替がありました」 email (owner, 2026-12-10) the job opens the contract page
linked in the email, keeps its text in `csv\switch-<id>.txt` and sends it to `/api/parkdirect/switch`,
which adds the Park Direct car and marks the 鈴江 car with the same plate as moved
(`lib/parkdirect-switch.js`; migration `20261210000900_parkdirect_switch.sql`).

Status: the screens were recorded on 2026-12-02 (`park-direct-site.mjs`) and the same export was
checked by hand; the job itself has not yet run end to end on the office PC.

Setup (once): run the migration `20261202000800_parkdirect_notices.sql`, set `PARKDIRECT_SYNC_SECRET`
in Vercel, add the same value as the script property PARKDIRECT_SYNC_SECRET of the combined Apps Script, then
on the PC:

    powershell -ExecutionPolicy Bypass -File setup.ps1

The Park Direct password and the secret are typed by the owner and stored encrypted (Windows DPAPI).
Log: `%LOCALAPPDATA%\yatsuka-parkdirect\sync.log`.
