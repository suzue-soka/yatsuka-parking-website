// Google Apps Script for suzue.soka@gmail.com — owner, 2026-12-02.
// Every 5 minutes it sends new emails to the website (the HENNGE code is valid only 10 minutes, so the
// office PC needs it quickly; with no new email the script sends nothing):
//   - AMS 対応報告書 (no-reply@amano-ams.jp)                 -> /api/ams/ingest        (AMS_INGEST_SECRET)
//   - HENNGE verification codes (notice@transfer.hennge.com) -> /api/ams/hennge-code   (AMS_INGEST_SECRET)
//   - Park Direct notices (no-reply@park-direct.jp)          -> /api/parkdirect/notify (PARKDIRECT_SYNC_SECRET)
// Each sent thread gets a Gmail label (yatsuka/...), so it is sent once. A source whose secret is not set
// in the script properties is skipped. Run setup() once to create the trigger.
// Replaces scripts/parkdirect-gmail/Code.gs (PR 26): install only this one.
//
// The same file is installed in admin@suzue-soka.co.jp (owner, 2026-12-21). Only there:
//   - mails that reached admin@ as automatic forwarding copies from suzue.soka@gmail.com are skipped (that
//     mailbox keeps its copy and its own script already sends it); mails sent straight to admin@ are sent;
//   - each sent thread also gets the mailbox's own label (adminLabel below; the labels already exist in admin@).
// In suzue.soka@gmail.com the script does exactly what it did before.

const SITE = 'https://www.yatsuka-parking.jp';
const ADMIN_MAILBOX = 'admin@suzue-soka.co.jp';
const FORWARDING_MAILBOX = 'suzue.soka@gmail.com';

const SOURCES = [
  {
    label: 'yatsuka/ams-sent',
    query: 'from:no-reply@amano-ams.jp subject:対応報告書 newer_than:30d',
    from: 'no-reply@amano-ams.jp',
    path: '/api/ams/ingest',
    secret: 'AMS_INGEST_SECRET',
    adminLabel: '1 駐車場/AMS対応報告',
    payload: (m) => ({ gmailId: m.getId(), subject: m.getSubject(), body: m.getPlainBody() }),
  },
  {
    label: 'yatsuka/hennge-sent',
    query: 'from:notice@transfer.hennge.com subject:認証コード newer_than:1d',
    from: 'notice@transfer.hennge.com',
    path: '/api/ams/hennge-code',
    secret: 'AMS_INGEST_SECRET',
    adminLabel: '1 駐車場/AMS対応報告',
    payload: (m) => ({ gmailId: m.getId(), subject: m.getSubject(), body: m.getPlainBody(), date: m.getDate().toISOString() }),
  },
  {
    label: 'yatsuka/park-direct-sent',
    query: 'from:no-reply@park-direct.jp newer_than:7d',
    from: 'no-reply@park-direct.jp',
    path: '/api/parkdirect/notify',
    secret: 'PARKDIRECT_SYNC_SECRET',
    adminLabel: '1 駐車場/Park Direct',
    payload: (m) => ({ id: m.getId(), subject: m.getSubject(), body: m.getPlainBody(), date: m.getDate().toISOString() }),
  },
];

function forwardAll() {
  const props = PropertiesService.getScriptProperties();
  const inAdmin = String(Session.getEffectiveUser().getEmail() || '').toLowerCase() === ADMIN_MAILBOX;
  for (const s of SOURCES) {
    const secret = props.getProperty(s.secret);
    if (!secret) {
      console.log(`skip ${s.path}: script property ${s.secret} is not set`);
      continue;
    }
    const label = GmailApp.getUserLabelByName(s.label) || GmailApp.createLabel(s.label);
    const threads = GmailApp.search(`${s.query} -label:${s.label.replace(/\//g, '-')}`, 0, 20);
    const adminLabel = inAdmin ? GmailApp.getUserLabelByName(s.adminLabel) : null;
    if (inAdmin && !adminLabel) console.log(`label ${s.adminLabel} not found in ${ADMIN_MAILBOX}: not applied`);
    for (const thread of threads) {
      let ok = true;
      let sent = false;
      for (const m of thread.getMessages()) {
        if (inAdmin && forwardedFrom(m, FORWARDING_MAILBOX)) {
          console.log(`skipped ${m.getId()}: copy forwarded from ${FORWARDING_MAILBOX}, sent by that mailbox's script`);
          continue;
        }
        // Security audit findings 9 and 11 (2026-12-16): the real sender address, not the From text, and a
        // DKIM signature of the sender's own domain that Gmail checked. Anything else is skipped and logged.
        if (!fromSender(m, s.from)) {
          console.log(`skipped ${m.getId()}: not from ${s.from} with a valid DKIM signature`);
          continue;
        }
        const res = UrlFetchApp.fetch(SITE + s.path, {
          method: 'post',
          contentType: 'application/json',
          headers: { Authorization: `Bearer ${secret}` },
          payload: JSON.stringify(s.payload(m)),
          muteHttpExceptions: true,
        });
        console.log(`${s.path} ${m.getSubject()} -> ${res.getResponseCode()} ${res.getContentText().slice(0, 200)}`);
        if (res.getResponseCode() !== 200) ok = false;
        else sent = true;
      }
      if (ok) thread.addLabel(label);
      if (ok && sent && adminLabel) thread.addLabel(adminLabel);
    }
  }
}

// The bare address in the From header must be exactly the expected one, and Gmail's own
// Authentication-Results header (the first one, added by mx.google.com on arrival) must show dkim=pass for the
// sender's domain. Checked 2026-12-16 on real mail: AMS (header.i=@amano-ams.jp), HENNGE
// (header.i=@transfer.hennge.com) and Park Direct (header.i=@park-direct.jp) all pass.
function fromSender(m, address) {
  const from = String(m.getFrom() || '');
  const bracket = from.match(/<([^<>]*)>\s*$/);
  const bare = (bracket ? bracket[1] : from).trim().toLowerCase();
  if (bare !== address) return false;
  const domain = address.split('@')[1];
  const raw = m.getRawContent();
  const head = raw.slice(0, raw.search(/\r?\n\r?\n/));
  const unfolded = head.replace(/\r?\n[ \t]+/g, ' ');
  const results = unfolded.split(/\r?\n/).find((l) => /^Authentication-Results:\s*mx\.google\.com;/i.test(l));
  if (!results) return false;
  return results
    .split(';')
    .some((part) => {
      const p = part.trim().toLowerCase();
      const i = p.match(/header\.(?:i|d)=@?([a-z0-9.-]+)/);
      return p.startsWith('dkim=pass') && i && i[1] === domain;
    });
}

// True when the message reached this mailbox through Gmail's automatic forwarding from `address`. Gmail keeps the
// original delivery headers on the forwarded copy (Delivered-To and "Received: ... for <address>") and adds
// X-Forwarded-For / X-Forwarded-To; a mail sent straight to admin@ has none of them for `address`. Only these
// delivery headers are read, never To/Cc, so a mail addressed to both mailboxes is still sent from both.
function forwardedFrom(m, address) {
  const raw = m.getRawContent();
  const head = raw.slice(0, raw.search(/\r?\n\r?\n/)).replace(/\r?\n[ \t]+/g, ' ').toLowerCase();
  const a = address.toLowerCase();
  return head.split(/\r?\n/).some((l) =>
    (/^(delivered-to|x-forwarded-for|x-forwarded-to):/.test(l) && l.includes(a)) ||
    (/^received:/.test(l) && l.includes(`for <${a}>`)));
}

function setup() {
  for (const t of ScriptApp.getProjectTriggers()) ScriptApp.deleteTrigger(t);
  ScriptApp.newTrigger('forwardAll').timeBased().everyMinutes(5).create();
  forwardAll();
}
