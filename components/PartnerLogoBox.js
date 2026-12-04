import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/lib/supabase/config';
import { storePlaceholderSvg } from '@/lib/partner-icons';

export const logoUrl = (path) => `${SUPABASE_URL}/storage/v1/object/public/partner-logos/${path}`;

// Stores in the home page logo box (owner, 2026-12-04): active (QR割引発券機 delivered), website listing
// consent ticked (permission_a; the store can untick it any time in the portal), oldest approval first.
// A store whose logo is not approved yet shows its name. Errors show the sample frames.
async function listedPartners() {
  try {
    const sb = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await sb.rpc('listed_partners');
    return error ? [] : data || [];
  } catch {
    return [];
  }
}

export default async function PartnerLogoBox({ c }) {
  const stores = await listedPartners();
  if (stores.length) {
    return (
      <ul className="store-logos">
        {stores.map((s, i) => (
          <li key={`${i}-${s.name}`} className="store-logo">
            {s.logo_path ? <img src={logoUrl(s.logo_path)} alt={s.name} loading="lazy" /> : <strong>{s.name}</strong>}
          </li>
        ))}
      </ul>
    );
  }
  // Sample frames until the first real store is listed; removed then (owner, 2026-11-30 and 2026-12-04).
  return (
    <div className="store-placeholders">
      {['store', 'restaurant', 'clinic'].map((k, i) => (
        <div key={k} className="store-placeholder">
          <span className="store-placeholder-icon" dangerouslySetInnerHTML={{ __html: storePlaceholderSvg(k) }} />
          <strong>{c.partnersPage.placeholders[i]}</strong>
          <span className="store-placeholder-soon">{c.partnersPage.comingSoon}</span>
        </div>
      ))}
    </div>
  );
}
