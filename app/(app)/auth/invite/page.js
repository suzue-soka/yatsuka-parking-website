import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { findInvite } from '@/lib/partner-invite';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { isLang } from '@/lib/lang';
import { acceptInvite } from './actions';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false, follow: false }, referrer: 'no-referrer' };

// Landing page of the shop's 7-day invitation link (owner, 2026-12-23). Opening it changes nothing: only the
// button uses the link, so a mail scanner or a link preview that opens it does not use it up.
export default async function InvitePage({ searchParams }) {
  const sp = await searchParams;
  const token = typeof sp.t === 'string' ? sp.t : '';
  let row = null;
  let checkFailed = false;
  if (token && !sp.gone) {
    try {
      row = await findInvite(createAdminClient(), token);
    } catch (e) {
      console.error('invitation could not be read', e?.message);
      checkFailed = true;
    }
  }
  const lang = isLang(row?.lang) ? row.lang : await getAppLang();
  const t = appText(lang).invite;

  return (
    <section className="wrap section" style={{ maxWidth: 520 }}>
      <div className="card">
        <h1 style={{ marginTop: 0, fontSize: 24 }}>{t.title}</h1>
        {row ? (
          <form action={acceptInvite} className="form">
            {sp.failed && <p className="alert" role="alert">{t.failed}</p>}
            <p style={{ margin: 0 }}>{t.lead}</p>
            <input type="hidden" name="t" value={token} />
            <button className="btn btn-primary" type="submit">
              {t.button}
            </button>
          </form>
        ) : (
          <div className="form">
            <p className="alert" role="alert">{checkFailed ? t.failed : t.gone}</p>
            <Link className="btn btn-line" href="/login">
              {t.toLogin}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
