// Google Apps Script for suzue.soka@gmail.com (owner, 2026-12-02).
// Every 10 minutes: sends each new email from Park Direct (no-reply@park-direct.jp) to the website,
// which keeps only the ones about a new contract or a cancellation (lib/parkdirect-mail.js).
// Sent threads get the Gmail label "yatsuka/park-direct-sent" so they are sent once.
// Script property PARKDIRECT_SYNC_SECRET: the same value as in Vercel (typed by the owner).
// Run setup() once to create the 10-minute trigger.

const SITE = 'https://www.yatsuka-parking.jp';
const LABEL = 'yatsuka/park-direct-sent';

function checkParkDirect() {
  const secret = PropertiesService.getScriptProperties().getProperty('PARKDIRECT_SYNC_SECRET');
  if (!secret) throw new Error('Script property PARKDIRECT_SYNC_SECRET is not set');
  const label = GmailApp.getUserLabelByName(LABEL) || GmailApp.createLabel(LABEL);
  const threads = GmailApp.search(`from:no-reply@park-direct.jp -label:${LABEL.replace('/', '-')} newer_than:7d`, 0, 50);
  for (const thread of threads) {
    let ok = true;
    for (const m of thread.getMessages()) {
      if (!/no-reply@park-direct\.jp/.test(m.getFrom())) continue;
      const res = UrlFetchApp.fetch(`${SITE}/api/parkdirect/notify`, {
        method: 'post',
        contentType: 'application/json',
        headers: { Authorization: `Bearer ${secret}` },
        payload: JSON.stringify({ id: m.getId(), subject: m.getSubject(), body: m.getPlainBody(), date: m.getDate().toISOString() }),
        muteHttpExceptions: true,
      });
      console.log(`${m.getSubject()} -> ${res.getResponseCode()} ${res.getContentText().slice(0, 200)}`);
      if (res.getResponseCode() !== 200) ok = false;
    }
    if (ok) thread.addLabel(label);
  }
}

function setup() {
  for (const t of ScriptApp.getProjectTriggers()) if (t.getHandlerFunction() === 'checkParkDirect') ScriptApp.deleteTrigger(t);
  ScriptApp.newTrigger('checkParkDirect').timeBased().everyMinutes(10).create();
  checkParkDirect();
}
