import StatusBadge from '@/components/StatusBadge';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import PageTitle from '@/components/portal/PageTitle';
import Notice, { AmanoNotice } from '@/components/Notice';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { onbText } from '@/lib/content/onboarding';
import { programText } from '@/lib/content/program';
import { jstDate } from '@/lib/dates';
import { loadPartnerWatch } from '@/lib/partner-watch';

export const dynamic = 'force-dynamic';
export async function generateMetadata() {
  return { title: onbText(await getAppLang()).admin.partners, robots: { index: false, follow: false } };
}

const FILTERS = ['applied', 'machine_request', 'logo_check', 'amano_unsent', 'no_usage', 'value_check', 'after_end', 'approved', 'active', 'terminated', 'rejected'];
const FILTER_GROUPS = [
  ['todo', ['machine_request', 'logo_check', 'amano_unsent']],
  ['usage', ['no_usage', 'value_check', 'after_end']],
];
// Sortable columns, in the same order as O.admin.th. Status sorts by workflow order, not alphabetically.
const COLS = ['partner_code', 'name', 'category', 'status', 'created_at'];
const STATUS_ORDER = ['applied', 'approved', 'active', 'terminated', 'rejected'];
const SORT_LABEL = { ja: '並び替え', en: 'Sort by', zh: '排序' };

export default async function AdminPartners({ searchParams }) {
  const { supabase, claims } = await requireAdmin();
  const lang = await getAppLang();
  const T = appText(lang);
  const O = onbText(lang);
  const P = programText(lang);
  const sp = await searchParams;
  const status = FILTERS.includes(sp?.status) ? sp.status : null;

  // Internal columns (notes, tokens, document path) are not granted to signed-in users, shops and admin alike
  // (Jose 2026-12-22): read the whole row with the service role, after requireAdmin.
  let q = createAdminClient().from('partners').select('*').order('created_at', { ascending: false });
  if (status === 'machine_request') {
    // Partners with a request for extra machines waiting for approval.
    const { data: reqs } = await supabase.from('machine_requests').select('partner_id').eq('kind', 'additional').eq('status', 'pending');
    q = q.in('id', [...new Set((reqs || []).map((r) => r.partner_id))]);
  } else if (status === 'logo_check') {
    // Logos the stores sent from the portal, waiting for 鈴江's check (owner, 2026-12-06)
    q = q.not('logo_pending_path', 'is', null);
  } else if (['amano_unsent', 'no_usage', 'value_check', 'after_end'].includes(status)) {
    // After approval (owner, 2026-12-09), see lib/partner-watch.js
    const w = await loadPartnerWatch(supabase);
    q = q.in('id', w[{ amano_unsent: 'amano', no_usage: 'noUsage', value_check: 'value', after_end: 'after' }[status]]);
  } else if (status) q = q.eq('status', status);
  const { data: list } = await q;

  // How many shops each filter holds, shown on its chip (owner, 2026-12-21, UI UX Pro Max audit item 5)
  const [{ data: allRows }, { data: pendingReqs }, watch] = await Promise.all([
    supabase.from('partners').select('id, status, logo_pending_path'),
    supabase.from('machine_requests').select('partner_id').eq('kind', 'additional').eq('status', 'pending'),
    loadPartnerWatch(supabase),
  ]);
  const everyone = allRows || [];
  const count = {
    all: everyone.length,
    machine_request: new Set((pendingReqs || []).map((r) => r.partner_id)).size,
    logo_check: everyone.filter((r) => r.logo_pending_path).length,
    amano_unsent: watch.amano.length,
    no_usage: watch.noUsage.length,
    value_check: watch.value.length,
    after_end: watch.after.length,
  };
  for (const st of STATUS_ORDER) count[st] = everyone.filter((r) => r.status === st).length;

  const sort = COLS.includes(sp?.sort) ? sp.sort : 'partner_code';
  const dir = sp?.dir === 'asc' || sp?.dir === 'desc' ? sp.dir : sort === 'created_at' ? 'desc' : 'asc';
  const keyOf = (r) =>
    sort === 'status' ? STATUS_ORDER.indexOf(r.status) : sort === 'category' ? P.categories[r.category] || r.category || '' : r[sort] ?? '';
  const rows = [...(list || [])].sort((a, b) => {
    const x = keyOf(a), y = keyOf(b);
    if (x === '' && y !== '') return 1; // empty values (e.g. no ID yet) always last
    if (y === '' && x !== '') return -1;
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ja', { numeric: true });
    if (c) return dir === 'asc' ? c : -c;
    return String(a.partner_code || '~').localeCompare(String(b.partner_code || '~'), 'ja', { numeric: true }); // ties: by partner ID
  });
  // Default order (owner, 2026-12-11): applications waiting for review first; they have no Partner ID yet
  if (!sp?.sort) rows.sort((a, b) => (b.status === 'applied') - (a.status === 'applied'));
  const sortHref = (col) => {
    const qs = new URLSearchParams();
    if (status) qs.set('status', status);
    qs.set('sort', col);
    qs.set('dir', col === sort ? (dir === 'asc' ? 'desc' : 'asc') : col === 'created_at' ? 'desc' : 'asc');
    return `/admin/partners?${qs}`;
  };
  const chipHref = (f) => {
    const qs = new URLSearchParams();
    if (f) qs.set('status', f);
    if (sp?.sort) { qs.set('sort', sort); qs.set('dir', dir); }
    const t = qs.toString();
    return t ? `/admin/partners?${t}` : '/admin/partners';
  };

  return (
    <section className="wrap section app-page pd-page svc-partners">
      <PageTitle title={O.admin.partners} />
      <Notice lang={lang} sp={sp} o={O} extra={{ invited: `${sp?.name ? `${sp.name}：` : ''}${O.admin.invited}`, rejected: O.admin.rejectedDone }} />
      <AmanoNotice sp={sp} A={O.admin} />
      {/* Filters in three groups by meaning (owner, 2026-12-22): contract status, Suzue's to-dos, usage checks */}
      <div className="pf-status">
        <span className="pf-label" id="pf-status">{O.admin.filterGroups.status}</span>
        <nav className="pd-seg" aria-labelledby="pf-status">
          {[null, ...STATUS_ORDER].map((f) => (
            <Link key={f || 'all'} className={status === f ? 'is-on' : undefined} href={chipHref(f)} aria-current={status === f ? 'true' : undefined}>
              {f ? O.status[f] : O.admin.all}
              <span className="pf-n num">{count[f || 'all']}</span>
            </Link>
          ))}
        </nav>
      </div>
      <div className="pf-groups">
        {FILTER_GROUPS.map(([g, keys]) => (
          <section key={g} className="pf-grp" aria-labelledby={`pf-${g}`}>
            <h2 id={`pf-${g}`}>{O.admin.filterGroups[g]}</h2>
            {keys.map((f) => (
              <Link key={f} className={`pf-row${status === f ? ' is-on' : ''}${count[f] ? '' : ' is-zero'}`} href={chipHref(f)} aria-current={status === f ? 'true' : undefined}>
                <span>{O.status[f]}</span>
                <span className="pf-count num">{count[f]}</span>
              </Link>
            ))}
          </section>
        ))}
      </div>
      {/* Phones: the column headers are hidden, so the sort links come here */}
      <div className="sort-phone" role="group" aria-label={SORT_LABEL[lang] || SORT_LABEL.ja}>
        <span className="small muted">{SORT_LABEL[lang] || SORT_LABEL.ja}</span>
        {O.admin.th.map((h, i) => (
          <Link key={h} className={`chip${COLS[i] === sort ? ' active' : ''}`} href={sortHref(COLS[i])} aria-current={COLS[i] === sort ? 'true' : undefined}>
            {h}
            {COLS[i] === sort ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}
          </Link>
        ))}
      </div>
      <div className="card table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              {O.admin.th.map((h, i) => (
                <th key={h} scope="col" aria-sort={COLS[i] === sort ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                  <Link className="th-sort" href={sortHref(COLS[i])}>
                    {h}
                    <span aria-hidden="true">{COLS[i] === sort ? (dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
                  </Link>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="muted">
                  {O.admin.none}
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="num nowrap" data-label={O.admin.th[0]}>{r.partner_code || '—'}</td>
                <td className="c-a" data-label={O.admin.th[1]}>
                  <Link href={`/admin/partners/${r.id}`}>{r.name}</Link>
                </td>
                <td data-label={O.admin.th[2]}>{P.categories[r.category] || r.category || '—'}</td>
                <td className="c-s" data-label={O.admin.th[3]}>
                  {/* Icon and word together (owner, 2026-12-07); an application waiting for the shop's answer says so */}
                  <StatusBadge status={r.status === 'applied' && r.changes_requested_at ? 'changes' : r.status} label={r.status === 'applied' && r.changes_requested_at ? O.admin.review.fixBadge : O.status[r.status] || r.status} />
                </td>
                <td className="num nowrap" data-label={O.admin.th[4]}>{jstDate(r.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
