'use server';

import { revalidatePath } from 'next/cache';
import { createClient, getClaims } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { decodeReport } from '@/lib/parkingweb';
import { parseSpaceStatus } from '@/lib/parkdirect';
import { parseCount } from '@/lib/occupancy';
import { getAppLang } from '@/lib/app-lang';
import { parkDirectText } from '@/lib/content/parkdirect';

const MAX_BYTES = 1024 * 1024;

// Only a verified administrator. Returns { claims } or { error }.
async function admin(E) {
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (!claims || claims.aal !== 'aal2') return { error: E.relogin };
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', claims.sub).single();
  if (profile?.role !== 'admin') return { error: E.forbidden };
  return { claims };
}

async function currentContracts() {
  const { data } = await createAdminClient().from('parking_occupancy').select('monthly_contracts').eq('id', 1).maybeSingle();
  return data?.monthly_contracts ?? null;
}

// Read the space status file and show what it holds. Nothing is stored.
export async function readSpaceFile(prevState, formData) {
  const E = parkDirectText(await getAppLang()).errors;
  const who = await admin(E);
  if (who.error) return { error: who.error };

  const file = formData.get('file');
  if (!file || typeof file === 'string' || file.size === 0) return { error: E.noFile };
  if (file.size > MAX_BYTES) return { error: E.tooBig };
  const { summary, problems } = parseSpaceStatus(decodeReport(Buffer.from(await file.arrayBuffer())));
  if (problems.includes('header')) return { error: E.header };
  if (problems.includes('empty')) return { error: E.empty };
  if (problems.length) return { error: E.rows(problems.slice(0, 20).map((p) => p.replace(/^(row|duplicate):/, '')).join('、')) };

  return { ok: true, fileName: file.name, summary, current: await currentContracts() };
}

// Put the number of occupied spaces into the full-sign panel's monthly contracts. Only that number
// changes; the cars inside and everything else in the panel stay as they are.
export async function applyContracts(prevState, formData) {
  const E = parkDirectText(await getAppLang()).errors;
  const who = await admin(E);
  if (who.error) return { ...prevState, error: who.error };

  const n = parseCount(formData.get('count'));
  if (n == null) return { ...prevState, error: E.count };
  const db = createAdminClient();
  const before = await currentContracts();
  const { error } = await db
    .from('parking_occupancy')
    .update({ monthly_contracts: n, updated_at: new Date().toISOString(), updated_by: who.claims.sub })
    .eq('id', 1);
  if (error) return { ...prevState, error: E.save(error.message) };
  await db.from('audit_log').insert({
    actor: who.claims.sub,
    action: 'set_monthly_contracts_from_parkdirect',
    entity: 'parking_occupancy',
    entity_id: '1',
    detail: { contracts: n, before, file: String(formData.get('file_name') || '').slice(0, 200) },
  });
  revalidatePath('/admin');
  return { ...prevState, error: null, applied: n, current: n };
}
