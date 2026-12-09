// After approval (owner, 2026-12-09): partner ids that need admin's attention.
// - amano: the last email to Amano for the shop was not sent (admin is warned until it is sent again)
// - noUsage: approved or in-service shops without usage for 3 months (see partner_usage_watch)
// - value: shops with a discount above the value ordered for a button (see button_value_issues)
// Each list is empty until the SQL of 2026-12-09 is run.
export async function loadPartnerWatch(supabase) {
  const [{ data: mails }, { data: usage }, { data: values }, { data: after }] = await Promise.all([
    supabase.from('amano_mails').select('partner_id, result, at').order('at', { ascending: false }).limit(2000),
    supabase.rpc('partner_usage_watch'),
    supabase.rpc('button_value_issues'),
    // Termination (owner, 2026-12-09): use of a terminated shop's Btn. IDs after Amano disabled them
    supabase.rpc('terminated_usage'),
  ]);
  const last = new Map();
  for (const m of mails || []) if (!last.has(m.partner_id)) last.set(m.partner_id, m.result);
  return {
    amano: [...last].filter(([, r]) => r !== 'sent').map(([id]) => id),
    noUsage: (usage || []).filter((r) => r.no_usage).map((r) => r.partner_id),
    value: [...new Set((values || []).map((r) => r.partner_id))],
    after: [...new Set((after || []).map((r) => r.partner_id))],
  };
}
