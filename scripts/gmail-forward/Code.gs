// Google Apps Script for suzue.soka@gmail.com — owner, 2026-12-02.
// Every 5 minutes it sends new emails to the website (the HENNGE code is valid only 10 minutes, so the
// office PC needs it quickly; with no new email the script sends nothing):
//   - AMS 対応報告書 (no-reply@amano-ams.jp)                 -> /api/ams/ingest        (AMS_INGEST_SECRET)
//   - HENNGE verification codes (notice@transfer.hennge.com) -> /api/ams/hennge-code   (AMS_INGEST_SECRET)
//   - Park Direct notices (no-reply@park-direct.jp)          -> /api/parkdirect/notify (PARKDIRECT_SYNC_SECRET)
// Each sent thread gets a Gmail label (yatsuka/...), so it is sent once. A source whose secret is not set
// in the script properties is skipped. Run setup() once to create the trigger.
// Replaces scripts/parkdirect-gmail/Code.gs (PR 26): install only this one.

const SITE = 'https://www.yatsuka-parking.jp';

const SOURCES = [
  {
    label: 'yatsuka/ams-sent',
    query: 'from:no-reply@amano-ams.jp subject:対応報告書 newer_than:30d',
    from: /no-reply@amano-ams\.jp/,
    path: '/api/ams/ingest',
    secret: 'AMS_INGEST_SECRET',
    payload: (m) => ({ gmailId: m.getId(), subject: m.getSubject(), body: m.getPlainBody() }),
  },
  {
    label: 'yatsuka/hennge-sent',
    query: 'from:notice@transfer.hennge.com subject:認証コード newer_than:1d',
    from: /notice@transfer\.hennge\.com/,
    path: '/api/ams/hennge-code',
    secret: 'AMS_INGEST_SECRET',
    payload: (m) => ({ gmailId: m.getId(), subject: m.getSubject(), body: m.getPlainBody(), date: m.getDate().toISOString() }),
  },
  {
    label: 'yatsuka/park-direct-sent',
    query: 'from:no-reply@park-direct.jp newer_than:7d',
    from: /no-reply@park-direct\.jp/,
    path: '/api/parkdirect/notify',
    secret: 'PARKDIRECT_SYNC_SECRET',
    payload: (m) => ({ id: m.getId(), subject: m.getSubject(), body: m.getPlainBody(), date: m.getDate().toISOString() }),
  },
];

function forwardAll() {
  const props = PropertiesService.getScriptProperties();
  for (const s of SOURCES) {
    const secret = props.getProperty(s.secret);
    if (!secret) {
      console.log(`skip ${s.path}: script property ${s.secret} is not set`);
      continue;
    }
    const label = GmailApp.getUserLabelByName(s.label) || GmailApp.createLabel(s.label);
    const threads = GmailApp.search(`${s.query} -label:${s.label.replace(/\//g, '-')}`, 0, 20);
    for (const thread of threads) {
      let ok = true;
      for (const m of thread.getMessages()) {
        if (!s.from.test(m.getFrom())) continue;
        const res = UrlFetchApp.fetch(SITE + s.path, {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: `Bearer ${secret}` },
          payload: JSON.stringify(s.payload(m)),
          muteHttpExceptions: true,
        });
        console.log(`${s.path} ${m.getSubject()} -> ${res.getResponseCode()} ${res.getContentText().slice(0, 200)}`);
        if (res.getResponseCode() !== 200) ok = false;
      }
      if (ok) thread.addLabel(label);
    }
  }
}

function setup() {
  for (const t of ScriptApp.getProjectTriggers()) ScriptApp.deleteTrigger(t);
  ScriptApp.newTrigger('forwardAll').timeBased().everyMinutes(5).create();
  forwardAll();
}
