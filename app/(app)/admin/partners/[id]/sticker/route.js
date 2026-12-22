import { createClient, getClaims } from '@/lib/supabase/server';
import { pdfAssets, pdfResponse } from '@/lib/pdf/assets';
import { stickerPdf, geocode } from '@/lib/sticker-pdf';
import { websiteUrl } from '@/lib/sign-card';
import { logoUrl } from '@/components/PartnerLogoBox';
import { fitLogo } from '@/lib/logo-fit';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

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

/** The logo as PNG or JPEG bytes (a WebP logo is converted when sharp is available). */
async function logoBytes(data) {
  if (data[0] === 0x89 && data[1] === 0x50) return { logo: data, logoType: 'png' };
  if (data[0] === 0xff && data[1] === 0xd8) return { logo: data, logoType: 'jpeg' };
  try {
    const sharp = (await import('sharp')).default;
    return { logo: new Uint8Array(await sharp(data).png().toBuffer()), logoType: 'png' };
  } catch {
    return { logo: null, logoType: null };
  }
}

/**
 * The logo for the sticker. A logo with one flat background is cut to the logo itself and its background
 * colour fills the name box, as on the card in admin (owner, 2026-12-22, option 2); otherwise as uploaded.
 */
async function logoImage(path) {
  if (!path) return { logo: null, logoType: null, logoBg: null };
  const data = await bytes(logoUrl(path));
  if (!data) return { logo: null, logoType: null, logoBg: null };
  try {
    const sharp = (await import('sharp')).default;
    const { data: px, info } = await sharp(data).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const fit = fitLogo(px, info.width, info.height);
    if (fit) {
      const cut = await sharp(data).extract({ left: fit.box.x, top: fit.box.y, width: fit.box.w, height: fit.box.h }).png().toBuffer();
      return { logo: new Uint8Array(cut), logoType: 'png', logoBg: fit.rgb };
    }
  } catch {
    // Not readable here: the logo goes on the sticker as uploaded
  }
  return { ...(await logoBytes(data)), logoBg: null };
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

// Print file of a partner's map sign sticker (owner, 2026-12-16). Admins only (database rules); sign-in and
// 2-step verification apply.
export async function GET(request, { params }) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  const { id } = await params;
  const back = `/admin/partners/${id}`;
  if (!claims) return Response.redirect(new URL(`/login?next=${back}`, request.url), 303);
  if (claims.aal !== 'aal2') return Response.redirect(new URL(`/login/mfa?next=${back}`, request.url), 303);
  const { data: p } = await supabase.from('partners').select('id, partner_code, name, address, website, sign_sheet, logo_path, logo_pending_path').eq('id', id).maybeSingle();
  if (!p?.sign_sheet) return new Response('Not found', { status: 404 });
  const [{ logo, logoType, logoBg }, shop] = await Promise.all([logoImage(p.logo_path || p.logo_pending_path), geocode(p.address)]);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo' }).format(new Date());
  const pdf = await stickerPdf({
    partner: p,
    sheet: p.sign_sheet,
    logo,
    logoType,
    logoBg,
    websiteUrl: websiteUrl(p.website),
    shop,
    tiles: (z, x, y) => bytes(`https://cyberjapandata.gsi.go.jp/xyz/std/${z}/${x}/${y}.png`),
    assets: { ...(await pdfAssets()), noto: await notoFonts() },
    today,
  });
  return pdfResponse(pdf, `sticker-${p.partner_code || 'new'}.pdf`, new URL(request.url).searchParams.get('view') ? 'inline' : 'attachment');
}
