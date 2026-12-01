'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getClaims } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAppLang } from '@/lib/app-lang';
import { appText } from '@/lib/content/app';
import { headers } from 'next/headers';
import { importParkingWebFile, MAX_BYTES } from '@/lib/parkingweb-import';

export async function importCsv(prevState, formData) {
  const E = appText(await getAppLang()).import.errors;

  // 1. Only a verified administrator may import.
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims || claims.aal !== 'aal2') return { error: E.relogin };
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', claims.sub).single();
  if (profile?.role !== 'admin') return { error: E.forbidden };

  // 2. Read and check the file.
  const file = formData.get('file');
  if (!file || typeof file === 'string' || file.size === 0) return { error: E.noFile };
  if (file.size > MAX_BYTES) return { error: E.tooBig };
  const bytes = Buffer.from(await file.arrayBuffer());

  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') || 'https'}://${h.get('x-forwarded-host') || h.get('host')}`;
  const res = await importParkingWebFile(createAdminClient(), { bytes, fileName: file.name, actor: claims.sub, source: 'upload', origin });
  revalidatePath('/admin');
  if (res.error === 'blocked') return { error: E.blocked, problems: res.problems };
  if (res.error === 'tooBig') return { error: E.tooBig };
  if (res.error) return { error: E[res.error](res.message) };
  const { runId, ...rest } = res;
  return rest;
}
