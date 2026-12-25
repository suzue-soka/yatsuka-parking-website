import { createClient, getClaims } from '@/lib/supabase/server';
import { pdfAssets, pdfResponse } from '@/lib/pdf/assets';
import { stickerPdf, geocode } from '@/lib/sticker-pdf';
import { shopPin } from '@/lib/map-tiles';
import { createAdminClient } from '@/lib/supabase/admin';
import { websiteUrl } from '@/lib/sign-card';
import { logoUrl } from '@/components/PartnerLogoBox';
import { stickerLogo } from '@/lib/logo-print';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Bytes of a URL, or null. */
async function bytes(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return res.ok ? new Uint8Array(await res.arrayBuffer()) : null;
  } catch {
    return null;
  }
}

/** The logo for the sticker, as lib/logo-print.js cuts it (owner, 2026-12-22, option 2). */
async function logoImage(path) {
  if (!path) return { logo: null, logoType: null, logoBg: null };
  const data = await bytes(logoUrl(path));
  if (!data) return { logo: null, logoType: null, logoBg: null };
  const { logo, logoType, logoBg } = await stickerLogo(data);
  return { logo, logoType, logoBg };
}

/** Noto Sans JP at the site's weights, so the sticker matches the card on the site (owner, 2026-12-22). */
let noto;
async function notoFonts() {
  if (!noto) {
    noto = {};
    for (const w of [400, 500, 700, 900]) {
      try {
        noto[w] = await readFile(path.join(process.cwd(), `assets/fonts/NotoSansJP-${w}.ttf`));
      } catch {
        noto[w] = null;
      }
    }
  }
  return noto;
}

/** The approved map (public/maps/shop-area.svg) as a PNG about 330 dpi at 170 mm, made once per server. */
let mapPng;
async function areaMap() {
  if (mapPng === undefined) {
    try {
      const svg = await readFile(path.join(process.cwd(), 'public/maps/shop-area.svg'));
      mapPng = await sharp(svg, { density: 144 }).png().toBuffer();
    } catch {
      mapPng = null;
    }
  }
  return mapPng;
}

/** The pin moved by hand (partners.map_pin, internal column: read with the service role, for admins only). */
async function movedPin(supabase, claims, id) {
  const { data: me } = await supabase.from('profiles').select('role').eq('id', claims.sub).maybeSingle();
  if (me?.role !== 'admin') return null;
  const { data } = await createAdminClient().from('partners').select('map_pin').eq('id', id).maybeSingle();
  return data?.map_pin || null;
}

// Print file of a partner's map sign sticker (owner, 2026-12-16). Admins only (database rules); sign-in and
// 2-step verification apply.
export async function GET(request, { params }) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  const { id } = await params;
  const back = `/admin/partners/${id}`;
  if (!claims) return Response.redirect(new URL(`/login?next=${back}`, request.url), 303);
  if (claims.aal !== 'aal2') return Response.redirect(new URL(`/login/mfa?next=${back}`, request.url), 303);
  const { data: p } = await supabase.from('partners').select('id, partner_code, name, category, address, website, sign_sheet, logo_path, logo_pending_path').eq('id', id).maybeSingle();
  if (!p?.sign_sheet) return new Response('Not found', { status: 404 });
  const [{ logo, logoType, logoBg }, found, map, mapPin] = await Promise.all([logoImage(p.logo_path || p.logo_pending_path), geocode(p.address), areaMap(), movedPin(supabase, claims, id)]);
  // The pin the admin moved by hand wins over the address (owner, 2026-12-25)
  const shop = shopPin(mapPin, found, p.address);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
  const pdf = await stickerPdf({
    partner: p,
    sheet: p.sign_sheet,
    logo,
    logoType,
    logoBg,
    websiteUrl: websiteUrl(p.website),
    shop,
    map,
    assets: { ...(await pdfAssets()), noto: await notoFonts() },
    today,
  });
  return pdfResponse(pdf, `sticker-${p.partner_code || 'new'}.pdf`, new URL(request.url).searchParams.get('view') ? 'inline' : 'attachment');
}
