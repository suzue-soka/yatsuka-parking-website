// Deletion of applicants' proof documents as the privacy policy says (owner, 2026-12-09):
// 本人確認書類等：審査完了後1年（却下の場合は3か月）. Review is complete when the application is approved
// (approved_at) or rejected (rejected_at). Runs in the daily job; each deletion is written to the audit log.

/** Cut-off times (ISO) for a run at `now`: documents reviewed before them are deleted. */
export function retentionCutoffs(now = new Date()) {
  const back = (months) => {
    const d = new Date(now.getTime());
    d.setUTCMonth(d.getUTCMonth() - months);
    return d.toISOString();
  };
  return { approvedBefore: back(12), rejectedBefore: back(3), rejectedRecordBefore: back(36) };
}

export async function runDocumentRetention(admin, now = new Date()) {
  const { approvedBefore, rejectedBefore } = retentionCutoffs(now);
  const cols = 'id, doc_path, status, approved_at, rejected_at';
  const [{ data: rejected, error: e1 }, { data: approved, error: e2 }] = await Promise.all([
    admin.from('partners').select(cols).not('doc_path', 'is', null).eq('status', 'rejected').lt('rejected_at', rejectedBefore),
    admin.from('partners').select(cols).not('doc_path', 'is', null).neq('status', 'rejected').lt('approved_at', approvedBefore),
  ]);
  if (e1 || e2) throw new Error((e1 || e2).message);
  const deleted = [];
  const failed = [];
  for (const p of [...(rejected || []), ...(approved || [])]) {
    const { error: rmErr } = await admin.storage.from('applications').remove([p.doc_path]);
    if (rmErr) {
      failed.push(`${p.id}: ${rmErr.message}`);
      continue;
    }
    const { error: upErr } = await admin.from('partners').update({ doc_path: null }).eq('id', p.id).eq('doc_path', p.doc_path);
    if (upErr) {
      failed.push(`${p.id}: ${upErr.message}`);
      continue;
    }
    const reviewed = p.status === 'rejected' ? { rejected_at: p.rejected_at } : { approved_at: p.approved_at };
    await admin.from('audit_log').insert({ actor: null, action: 'delete_document_retention', entity: 'partner', entity_id: p.id, detail: { status: p.status, ...reviewed } });
    deleted.push(p.id);
  }
  return { deleted: deleted.length, failed };
}

/**
 * Three months after a rejection, the applicant's personal data is erased (Jose 2026-12-22); the name, number,
 * rejection date and reason stay as the record. The database function erase_rejected_applicant says which
 * fields (migration 20261222000500). Applications rejected automatically (re-submission link expired) too.
 */
export async function runRejectedErasure(admin, now = new Date()) {
  const { rejectedBefore } = retentionCutoffs(now);
  const { data, error } = await admin
    .from('partners')
    .select('id')
    .eq('status', 'rejected')
    .is('personal_data_erased_at', null)
    .lt('rejected_at', rejectedBefore);
  if (error) throw new Error(error.message);
  let erased = 0;
  const failed = [];
  for (const p of data || []) {
    const { data: ok, error: e } = await admin.rpc('erase_rejected_applicant', { p_partner: p.id });
    if (e) failed.push(`${p.id}: ${e.message}`);
    else if (ok) erased += 1;
  }
  return { erased, failed };
}

/**
 * Three years after a rejection, what was kept is deleted too (Jose 2026-12-22, privacy policy section 5).
 * The database function delete_rejected_record says what (migration 20261222000500) and checks the 3 years again.
 */
export async function runRejectedRecordDeletion(admin, now = new Date()) {
  const { rejectedRecordBefore } = retentionCutoffs(now);
  const { data, error } = await admin.from('partners').select('id').eq('status', 'rejected').lt('rejected_at', rejectedRecordBefore);
  if (error) throw new Error(error.message);
  let deleted = 0;
  const failed = [];
  for (const p of data || []) {
    const { data: ok, error: e } = await admin.rpc('delete_rejected_record', { p_partner: p.id });
    if (e) failed.push(`${p.id}: ${e.message}`);
    else if (ok) deleted += 1;
  }
  return { deleted, failed };
}
