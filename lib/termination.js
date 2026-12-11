// Termination of a partner contract (owner, 2026-12-09), server only.
// On the end date the daily job emails Amano to disable the use of the shop's QR割引発券機 in the parking
// system; each attempt is recorded in amano_mails (kind 'disable'), so admin is warned until it is sent.
import { SITE } from '@/lib/site';
import { sendMail, ownAddress } from '@/lib/mail';
import { amanoDisableMail } from '@/lib/content/mail';
import { machinesOf, amanoMachineLine, two } from '@/lib/button-ids';

const addressList = (v) => String(v || '').split(',').map((a) => a.trim()).filter(Boolean);
const jaDate = (d) => {
  const [y, m, day] = d.split('-').map(Number);
  return `${y}年${m}月${day}日`;
};

/** Columns of amano_mails that keep a copy of the email (owner, 2026-12-11). */
export const mailCopy = (c) => (c ? { to_addr: c.to || null, cc_addr: c.cc || null, subject: c.subject || null, body: c.text || null } : {});

/** Sends the disable request for one shop and records it. `admin` is the service-role client. Returns 'sent', 'unset' or the error. */
export async function sendDisableMail(admin, partnerId, actor = null) {
  let result;
  let copy = null;
  try {
    const to = addressList(SITE.amanoOrderEmail);
    if (!to.length) result = 'unset';
    else {
      const cc = [...new Set([...addressList(SITE.amanoOrderCc), ownAddress()].filter(Boolean))];
      const { data: p } = await admin.from('partners').select('name, address, phone, termination_on').eq('id', partnerId).single();
      if (!p?.termination_on) throw new Error('no end date');
      const { data: rows } = await admin.from('store_numbers').select('store_no, machine_no, button, value, valid_to').eq('partner_id', partnerId).is('valid_to', null);
      const numbered = machinesOf(rows);
      // A shop from before the Btn. IDs: its 店No. are listed as they are
      const machines = numbered.length
        ? numbered.map((m) => [`QR割引発券機${m.no}`, amanoMachineLine(m)])
        : (rows || []).map((r) => ['店No.', two(r.store_no)]);
      if (!machines.length) throw new Error('no Btn. ID for this shop');
      const mail = amanoDisableMail({ name: p.name, address: p.address, phone: p.phone, end: jaDate(p.termination_on), machines });
      const envelope = { to: to.join(', '), cc: cc.length ? cc.join(', ') : undefined };
      copy = { ...envelope, subject: mail.subject, text: mail.text };
      await sendMail({ ...envelope, ...mail });
      result = 'sent';
    }
  } catch (e) {
    result = e.message || 'error';
  }
  const kind = result === 'sent' || result === 'unset' ? result : 'failed';
  await admin.from('amano_mails').insert({ partner_id: partnerId, kind: 'disable', result: kind, error: kind === 'failed' ? String(result).slice(0, 500) : null, sent_by: actor, ...mailCopy(copy) });
  if (result === 'sent') await admin.from('partners').update({ amano_disable_mailed_at: new Date().toISOString() }).eq('id', partnerId);
  return result;
}

/** Daily job: every shop whose end date has come and whose request to Amano was not sent yet. */
export async function runTerminationMails(admin, today) {
  const { data: due, error } = await admin
    .from('partners')
    .select('id')
    .in('status', ['approved', 'active'])
    .not('termination_on', 'is', null)
    .lte('termination_on', today)
    .is('amano_disable_mailed_at', null);
  if (error) return { error: error.message };
  const out = { sent: 0, notSent: [] };
  for (const p of due || []) {
    const r = await sendDisableMail(admin, p.id);
    if (r === 'sent') out.sent += 1;
    else out.notSent.push(`${p.id}: ${r}`);
  }
  return out;
}
