import { monthRange } from '@/lib/dates';

// Partners in service and their validations / estimated charge for a month (database function
// monthly_charge). Used by the admin home totals and the partner validations page.
export async function loadPartnerUsage(supabase, ym) {
  const { from, to } = monthRange(ym);
  const { data: all } = await supabase
    .from('partners')
    .select('id, partner_code, name, status, store_numbers(store_no, note, discount_types(hours, unit_yen))')
    .order('partner_code');
  // Loaner machines a store had during the month (owner, 2026-12-02); their validations are in its charge.
  const { data: loanRows } = await supabase
    .from('machine_loans')
    .select('partner_id, store_no, lent_on, returned_on')
    .lt('lent_on', to)
    .or(`returned_on.is.null,returned_on.gte.${from}`)
    .order('lent_on');
  for (const p of all || []) p.loans = (loanRows || []).filter((l) => l.partner_id === p.id);
  const partners = (all || []).filter((p) => p.partner_code && (['active', 'suspended', 'shipped'].includes(p.status) || p.loans.length));
  const charges = await Promise.all(
    partners.map(async (p) => {
      const { data } = await supabase.rpc('monthly_charge', { p_partner: p.id, p_month: from });
      return data?.[0] || { validation_count: 0, gross_yen: 0, volume_rate: 0, total_yen: 0 };
    }),
  );
  return {
    all: all || [],
    partners,
    charges,
    totalCount: charges.reduce((s, c) => s + c.validation_count, 0),
    totalYen: charges.reduce((s, c) => s + c.total_yen, 0),
  };
}
