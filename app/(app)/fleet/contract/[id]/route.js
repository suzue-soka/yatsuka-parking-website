import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { fleetUser } from '@/lib/fleet';

// Short-lived link to a signed contract (private bucket): only the account's own user and admins (owner, 2026-12-22).
export async function GET(request, { params }) {
  const user = await fleetUser();
  const id = Number((await params).id);
  if (!user || !Number.isInteger(id)) return new NextResponse('Not found', { status: 404 });
  const db = createAdminClient();
  const { data: a } = await db.from('fleet_approvals').select('fleet_account_id, pdf_path').eq('id', id).maybeSingle();
  if (!a?.pdf_path || (!user.admin && a.fleet_account_id !== user.accountId)) return new NextResponse('Not found', { status: 404 });
  const { data, error } = await db.storage.from('fleet-contracts').createSignedUrl(a.pdf_path, 600);
  if (error) return new NextResponse('Not found', { status: 404 });
  return NextResponse.redirect(data.signedUrl);
}
