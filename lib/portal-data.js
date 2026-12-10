// Server-side reads for the partner portal dashboard and usage page (owner, 2026-12-10).

/** All of the shop's QR tickets paid from `from` (inclusive) to `to` (exclusive), 'YYYY-MM-DD' JST.
 *  Read in pages of 1,000 rows: the API returns at most 1,000 rows per call. */
export async function fetchValidations(supabase, from, to) {
  const out = [];
  for (let start = 0; start < 100000; start += 1000) {
    const { data, error } = await supabase.rpc('my_validations', { p_from: from, p_to: to }).range(start, start + 999);
    if (error || !data) break;
    out.push(...data);
    if (data.length < 1000) break;
  }
  return out;
}
