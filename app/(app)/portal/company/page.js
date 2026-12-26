import SubmitButton from '@/components/SubmitButton';
import PostcodeInput from '@/components/PostcodeInput';
import AddressInput from '@/components/AddressInput';
import { postcodeText, billingPostcode } from '@/lib/postcode';
import PageTitle from '@/components/portal/PageTitle';
import StoreTabs from '@/components/portal/StoreTabs';
import RequestList from '@/components/RequestList';
import { jstDate } from '@/lib/dates';
import Notice from '@/components/Notice';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { programText } from '@/lib/content/program';
import { requirePartner } from '@/lib/portal-guard';
import { jstDateTime } from '@/lib/dates';
import { saveContact, requestChange, uploadLogo } from '../actions';
import { logoUrl } from '@/components/PartnerLogoBox';
import Switch from '@/components/Switch';
import StatusBadge from '@/components/StatusBadge';
import { dashText } from '@/lib/content/dashboard';
import HelpTitle from '@/components/HelpTitle';
import InvoiceEmailField from '@/components/InvoiceEmailField';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).company.title, robots: { index: false, follow: false } };
}

export default async function Company({ searchParams }) {
  const { supabase, claims, partner: p, lang, T, O } = await requirePartner('/portal/company');
  if (!p) return <p className="section app-page">{T.portal.noPartner}</p>;
  const C = O.company;
  const F = C.fields;
  const P = programText(lang);
  const sp = await searchParams;
  const D = dashText(lang);
  const { data: history } = await supabase.from('change_requests').select('id, changes, status, review_note, created_at').order('created_at', { ascending: false }).limit(20);
  // The shop's applications and requests with their state (owner, 2026-12-07); moved here from the
  // dashboard, whose "Requests in progress" card now shows the ones still open (owner, 2026-12-10).
  // Registration changes are not listed again here: 変更申請の履歴 on this page already shows them.
  const [{ data: machineReqs }] = await Promise.all([
    supabase.from('machine_requests').select('id, kind, status, created_at').order('created_at', { ascending: false }),
  ]);
  const R = O.requests;
  const requestRows = [
    ...(machineReqs || []).map((r) => ({ key: `m${r.id}`, name: R.kinds[r.kind] || r.kind, at: r.created_at, status: r.status })),
  ]
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .map((r) => ({ ...r, date: jstDate(r.at), statusLabel: R.status[r.status] || r.status }));
  // Latest value asked for each field that is still under review (history is newest first)
  const asked = {};
  for (const h of history || []) if (h.status === 'pending') for (const [k, v] of Object.entries(h.changes || {})) asked[k] ??= v;
  const billingFields = ['name', 'name_kana', 'representative', 'postal_code', 'address', 'billing_name', 'billing_postal_code', 'billing_address'];
  // The postcode invoices print (billing postcode, else the store's while the billing address is the store's)
  const shown = { ...p, billing_postal_code: billingPostcode(p) };
  const PC = postcodeText(lang);

  return (
    <section className="section app-page pd-page">
      <StoreTabs store={O.nav.company} account={O.nav.account} />
      <PageTitle title={C.title} />
      {sp?.ok !== 'logoSent' && <Notice sp={sp} o={O} extra={{ sent: O.sent }} lang={lang} detail={false} />}
      {sp?.logoErr && C.logoErr[sp.logoErr] && <p className="alert is-error" role="alert">{C.logoErr[sp.logoErr]}</p>}
      <div className="grid" style={{ alignItems: 'start' }}>
        <div>
        <div className="card">
          <h2 style={{ marginTop: 0 }}>{C.contactTitle}</h2>
          <p className="small muted">
            {F.partner_code}: <strong className="num">{p.partner_code}</strong> · {F.category}: {P.categories[p.category] || p.category || '—'} · {F.status}:{' '}
            {O.status[p.status]}
          </p>
          <form action={saveContact} className="form">
            {['contact_name', 'phone', 'email', 'website', 'hours', 'holidays'].map((k) => (
              <div key={k} className="form">
                <label htmlFor={k}>{F[k]}</label>
                <input
                  id={k}
                  name={k}
                  type={k === 'email' ? 'email' : k === 'phone' ? 'tel' : k === 'website' ? 'url' : 'text'}
                  defaultValue={p[k] || (k === 'hours' && p.open_time && p.close_time ? `${p.open_time}〜${p.close_time}` : '')}
                  maxLength={300}
                  required={['contact_name', 'phone', 'email'].includes(k)}
                />
              </div>
            ))}
            <InvoiceEmailField t={{ invoiceOther: C.invoiceOther, invoiceEmail: C.invoiceEmail, invoiceHint: C.invoiceHint }} defaultValue={p.invoice_email || ''} />
            <Switch name="permission_a" defaultChecked={p.permission_a} yes={D.yes} no={D.no}>{C.permissionA}</Switch>
            <p className="small muted">{C.contactNote}</p>
            <SubmitButton className="btn btn-primary">
              {C.save}
            </SubmitButton>
          </form>
        </div>

          {/* Logo for the home page logo box; Suzue approves it before it shows (owner, 2026-12-04) */}
          <div id="logo" className="card" style={{ marginTop: 'var(--space-xl)' }}>
            <HelpTitle help={C.logoNote} style={{ marginTop: 0 }}>{C.logoTitle}</HelpTitle>
            {sp?.ok === 'logoSent' && <p className="ok">{C.logoSent}</p>}
            <div className="logo-previews">
              {p.logo_path && (
                <figure className="store-logo">
                  <img src={logoUrl(p.logo_path)} alt="" />
                  <figcaption className="small muted">{C.logoLive}</figcaption>
                </figure>
              )}
              {p.logo_pending_path && (
                <figure className="store-logo">
                  <img src={logoUrl(p.logo_pending_path)} alt="" />
                  <figcaption className="small muted">{C.logoPending}</figcaption>
                </figure>
              )}
            </div>
            {/* When the logo goes online (owner, 2026-12-24): the shop turns 利用中 at its first discount in the Parking Web data */}
            {p.permission_a && p.status === 'approved' && <p className="small logo-when">{C.logoWhen}</p>}
            <form action={uploadLogo} className="form">
              <label htmlFor="logo-file">{C.logoFile}</label>
              <input id="logo-file" name="logo" type="file" accept="image/png,image/jpeg,image/webp" required />
              <SubmitButton className="btn btn-line">{C.logoUpload}</SubmitButton>
            </form>
          </div>
        </div>

        <div>
          <div className="card">
            <h2 style={{ marginTop: 0 }}>{C.billingTitle}</h2>
            <p className="small muted">{C.billingNote}</p>
            {/* Company name from the application, shown here (owner, 2026-12-24 "+++") */}
            <p className="small">
              {F.company_name}: <strong>{p.company_name || '—'}</strong>
            </p>
            <form action={requestChange} className="form">
              {billingFields.map((k) => (
                <div key={k} className="form">
                  <label htmlFor={k}>
                    {F[k]}
                    {asked[k] && <span className="field-tag"><StatusBadge status="pending" label={C.reqStatus.pending} /></span>}
                  </label>
                  {k === 'postal_code' || k === 'billing_postal_code' ? (
                    <PostcodeInput id={k} name={k} addressName={k === 'billing_postal_code' ? 'billing_address' : 'address'} className="w-postal" defaultValue={shown[k] || ''} hint={PC.hint} bad={PC.bad} />
                  ) : k === 'address' || k === 'billing_address' ? (
                    <AddressInput id={k} name={k} type="text" maxLength={300} defaultValue={shown[k] || ''} aria-describedby={asked[k] ? `${k}-asked` : undefined} />
                  ) : (
                    <input id={k} name={k} type="text" maxLength={300} defaultValue={shown[k] || ''} aria-describedby={asked[k] ? `${k}-asked` : undefined} />
                  )}
                  {asked[k] && <p id={`${k}-asked`} className="small field-asked">{C.asked(asked[k])}</p>}
                </div>
              ))}
              {/* Signs inside the car park: asked here, Suzue confirms (owner, 2026-12-15) */}
              <Switch name="permission_b" defaultChecked={p.permission_b} yes={D.yes} no={D.no}>
                {C.signRequest}
                {'permission_b' in asked && <span className="field-tag"><StatusBadge status="pending" label={C.reqStatus.pending} /></span>}
              </Switch>
              <p className="small muted" style={{ margin: 0 }}>{C.signNote}</p>
              <SubmitButton className="btn btn-line">
                {C.request}
              </SubmitButton>
            </form>
          </div>
          <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
            <h2 style={{ marginTop: 0 }}>{C.history}</h2>
            {(history || []).length === 0 ? (
              <p className="small muted">{C.none}</p>
            ) : (
              <ul className="small" style={{ paddingLeft: 20 }}>
                {history.map((h) => (
                  <li key={h.id}>
                    {jstDateTime(h.created_at)} <StatusBadge status={h.status} label={C.reqStatus[h.status]} />{' '}
                    {Object.entries(h.changes)
                      .map(([k, v]) => `${F[k] || k}: ${typeof v === 'boolean' ? C.signValue[v] : v}`)
                      .join(' / ')}
                    {h.review_note ? ` · ${h.review_note}` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      <RequestList title={R.title} head={R.head} rows={requestRows} none={R.none} />
    </section>
  );
}
