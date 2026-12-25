import PartnersView from '@/components/views/PartnersView';
import { createAdminClient } from '@/lib/supabase/admin';
import { partnerForToken, applicationSnapshot, correctionAmounts } from '@/lib/application-form';
import { keptSign } from '@/lib/sign-restore';
import { programText } from '@/lib/content/program';
import { jstToday } from '@/lib/dates';
import { SITE } from '@/lib/site';

// Re-submission page (owner, 2026-12-09): the shop opens it from the link Suzue emailed. The link is the
// only key, so the page shows the application only while the link is valid (unused, not past its last day).
const untilText = (lang, d) => {
  const [y, m, day] = d.split('-').map(Number);
  if (lang === 'en') return new Date(Date.UTC(y, m - 1, day)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  return `${y}年${m}月${day}日`;
};

export default async function ResubmitView({ lang, token }) {
  const t = programText(lang);
  let p = null;
  let req = null;
  try {
    const admin = createAdminClient();
    p = await partnerForToken(admin, token, jstToday());
    if (p) {
      const { data } = await admin.from('machine_requests').select('*').eq('partner_id', p.id).eq('kind', 'application').eq('status', 'pending').order('id', { ascending: false }).limit(1).maybeSingle();
      req = data;
    }
  } catch (e) {
    console.error('resubmit page', e?.message);
  }
  if (!p) {
    const tel = lang === 'ja' ? SITE.tel : SITE.telIntl;
    return (
      <section className="wrap section">
        <div className="card" style={{ maxWidth: 640 }}>
          <h1 style={{ marginTop: 0, fontSize: 24 }}>{t.resub.invalidTitle}</h1>
          <p>{t.resub.invalidBody}</p>
          <p>
            <a href={SITE.telHref} className="num nowrap">
              {tel}
            </a>
          </p>
        </div>
      </section>
    );
  }
  return <PartnersView lang={lang} resubmit={resubmitOf(p, req, lang, token)} />;
}

/** What the re-submission form opens with: the application, Suzue's corrections and what the shop already answered. */
export function resubmitOf(p, req, lang, token) {
  const base = applicationSnapshot(p, req);
  const rev = p.revision || {};
  const fields = { ...base.fields, ...(rev.fields || {}) };
  const category = rev.fields?.category || base.fields.category;
  const simNow = rev.sim || base.sim;
  // What the shop already answered stays filled in (owner, 2026-12-25): the card's business line and its own text on
  // the card, the paper roll sets; Suzue's correction wins where it changed the entry
  const kept = keptSign(p.sign_sheet, base, { store: fields.store, public_phone: fields.public_phone, category, sim: simNow });
  const resubmit = {
    token,
    fields,
    sim: {
      ...simNow,
      category,
      kind: simNow.kind || kept.kind,
      who: simNow.who || kept.who,
      paper: fields.paper_roll,
    },
    signEdits: kept.edits,
    changed: Array.isArray(rev.changed) ? rev.changed : [],
    needDoc: Boolean(rev.needDoc),
    hasDoc: Boolean(p.doc_path),
    untilText: untilText(lang, p.resubmit_until),
    // Amounts above the shop limit that Suzue set in the correction stay choices (owner, 2026-12-24)
    extra: correctionAmounts(p.revision),
  };
  return resubmit;
}
