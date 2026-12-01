'use server';

import { createClient, getClaims } from '@/lib/supabase/server';
import { decodeReport } from '@/lib/parkingweb';
import { parseSpaceStatus } from '@/lib/parkdirect';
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

  return { ok: true, fileName: file.name, summary };
}
