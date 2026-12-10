import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from '@/lib/supabase/config';

export const logoUrl = (path) => `${SUPABASE_URL}/storage/v1/object/public/partner-logos/${path}`;

// Stores in the home page logo box (owner, 2026-12-04): active (QR割引発券機 delivered), website listing
// consent ticked (permission_a; the store can untick it any time in the portal), oldest approval first.
// A store whose logo is not approved yet shows its name. Errors show nothing.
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
  // No sample frames: until the first real store is listed, only the sentence above the box shows
  // (owner, 2026-12-10; replaces the sample frames of 2026-11-30 and 2026-12-04).
  return null;
}
