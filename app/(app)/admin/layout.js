import AdminFrame from '@/components/admin/AdminFrame';
import { createClient, getClaims } from '@/lib/supabase/server';
import { getAppLang } from '@/lib/app-lang';

// Admin frame for every /admin page (owner, 2026-12-11), the same frame as the partner portal.
// Never redirects: the page itself (requireAdmin) sends everyone else to the login.
export default async function AdminLayout({ children }) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims || claims.aal !== 'aal2') return children;
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', claims.sub).single();
  if (profile?.role !== 'admin') return children;
  const lang = await getAppLang();
  return (
    <div className="wrap pd-wrap pd-admin">
      <AdminFrame lang={lang} email={claims.email}>
        {children}
      </AdminFrame>
    </div>
  );
}
