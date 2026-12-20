import PageTitle from '@/components/portal/PageTitle';
import StoreTabs from '@/components/portal/StoreTabs';
import AccountForms from '@/components/AccountForms';
import { getAppLang } from '@/lib/app-lang';
import { onbText } from '@/lib/content/onboarding';
import { requirePartner } from '@/lib/portal-guard';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).account.title, robots: { index: false, follow: false } };
}

export default async function Account() {
  const { claims, T, O } = await requirePartner('/portal/account');
  const A = O.account;
  return (
    <section className="section app-page pd-page">
      <StoreTabs store={O.nav.company} account={O.nav.account} />
      <PageTitle title={A.title} />
      <AccountForms email={claims.email} />
      <div className="card" style={{ marginTop: 'var(--space-xl)' }}>
        <p className="small" style={{ margin: 0 }}>{A.mfa}</p>
        <p className="small" style={{ margin: 'var(--space-md) 0 0' }}>{A.language}</p>
      </div>
    </section>
  );
}
