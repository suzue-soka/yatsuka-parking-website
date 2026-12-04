'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { LOGO_BUCKET, revalidateHome } from '@/lib/partner-logos';

// Suzue approves or turns down the logo a store uploaded (owner, 2026-12-04).
const back = (id, params) => redirect(`/admin/partners/${id}?${new URLSearchParams(params)}#logo`);
const UUID = /^[0-9a-f-]{36}$/;

async function load(fd) {
  await requireAdmin();
  const id = String(fd.get('id') || '');
  if (!UUID.test(id)) redirect('/admin/partners');
  const admin = createAdminClient();
  const { data: p, error } = await admin.from('partners').select('id, logo_path, logo_pending_path').eq('id', id).single();
  if (error || !p?.logo_pending_path) back(id, { err: error?.message?.slice(0, 200) || '—' });
  return { admin, p };
}

function done(id, ok) {
  revalidatePath(`/admin/partners/${id}`);
  revalidatePath('/portal/company');
  revalidateHome();
  back(id, { ok });
}

export async function approveLogo(fd) {
  const { admin, p } = await load(fd);
  const ext = p.logo_pending_path.split('.').pop();
  const live = `live/${p.id}/${Date.now()}.${ext}`;
  const { error: mvErr } = await admin.storage.from(LOGO_BUCKET).move(p.logo_pending_path, live);
  if (mvErr) back(p.id, { err: mvErr.message.slice(0, 200) });
  const { error } = await admin
    .from('partners')
    .update({ logo_path: live, logo_pending_path: null, logo_approved_at: new Date().toISOString() })
    .eq('id', p.id);
  if (error) back(p.id, { err: error.message.slice(0, 200) });
  if (p.logo_path) await admin.storage.from(LOGO_BUCKET).remove([p.logo_path]);
  done(p.id, 'saved');
}

export async function rejectLogo(fd) {
  const { admin, p } = await load(fd);
  const { error } = await admin.from('partners').update({ logo_pending_path: null }).eq('id', p.id);
  if (error) back(p.id, { err: error.message.slice(0, 200) });
  await admin.storage.from(LOGO_BUCKET).remove([p.logo_pending_path]);
  done(p.id, 'saved');
}
