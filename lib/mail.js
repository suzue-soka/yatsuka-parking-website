// Server-only email sender (Google SMTP with an app password).
// Vercel environment variables, added by the owner (never put the password in code or chat):
//   SMTP_USER      the mailbox that signs in, e.g. admin@suzue-soka.co.jp; it also receives Suzue's copies
//   SMTP_PASS      a Google app password for that mailbox (16 letters; spaces are ignored)
//   MAIL_FROM      optional: the sender address shown, e.g. noreply@suzue-soka.co.jp (must be a "Send mail
//                  as" address of SMTP_USER); empty = SMTP_USER
//   MAIL_REPLY_TO  optional: where replies go, e.g. info@suzue-soka.co.jp; empty = the sender address
// Company addresses: owner, 2026-12-08 (From noreply@, replies to info@).
import nodemailer from 'nodemailer';

const clean = (v) => String(v || '').trim().replace(/^['"]|['"]$/g, '');
const user = () => clean(process.env.SMTP_USER);
const pass = () => clean(process.env.SMTP_PASS).replace(/\s+/g, '');
const fromAddress = () => clean(process.env.MAIL_FROM) || user();
const replyTo = () => clean(process.env.MAIL_REPLY_TO) || fromAddress();

export const FROM_NAME = '谷塚駅東口共同駐車場（株式会社鈴江）';

/** The sending address itself (鈴江's mailbox), used to keep a copy of emails sent to Amano. */
export const ownAddress = () => user();

export function mailConfigured() {
  return Boolean(user() && pass());
}

export async function sendMail({ to, subject, text, html, cc, attachments }) {
  if (!mailConfigured()) throw new Error('SMTP_USER / SMTP_PASS not set in Vercel');
  const transport = nodemailer.createTransport({
    host: clean(process.env.SMTP_HOST) || 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: user(), pass: pass() },
  });
  await transport.sendMail({ from: { name: FROM_NAME, address: fromAddress() }, replyTo: replyTo(), to, cc, subject, text, html, attachments });
}
