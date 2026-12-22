// Address for a Japanese postcode (owner, 2026-12-22): prefecture, city and town from zipcloud, the free
// postcode service based on Japan Post's data. Called by components/PostcodeInput.js; the street number is
// typed by the user.
import { NextResponse } from 'next/server';
import { postcodeDigits } from '@/lib/postcode';

export async function GET(request) {
  const digits = postcodeDigits(new URL(request.url).searchParams.get('code'));
  if (!digits) return NextResponse.json({ address: null }, { status: 400 });
  try {
    const res = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${digits}`, { next: { revalidate: 86400 }, signal: AbortSignal.timeout(5000) });
    const data = await res.json();
    const rows = Array.isArray(data?.results) ? data.results : [];
    if (!rows.length) return NextResponse.json({ address: null });
    // One postcode can cover several towns: then only the part they share is filled in
    const first = rows[0];
    const town = rows.every((r) => r.address3 === first.address3) ? first.address3 : '';
    const city = rows.every((r) => r.address2 === first.address2) ? first.address2 : '';
    const address = `${first.address1}${city}${city ? town : ''}`;
    return NextResponse.json({ address }, { headers: { 'Cache-Control': 'public, max-age=86400' } });
  } catch {
    return NextResponse.json({ address: null }, { status: 502 });
  }
}
