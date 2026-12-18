// Website visitor statistics from Vercel Web Analytics (owner, 2026-12-18).
// Read on the server only. VERCEL_ANALYTICS_TOKEN is a project-scoped Vercel access token kept in the
// Vercel server environment; it is never sent to the browser. A project-scoped token needs no teamId.
// API: https://vercel.com/docs/analytics/web-analytics-api (visits/count, visits/aggregate; production only).
const API = 'https://api.vercel.com/v1/query/web-analytics/visits';
const PROJECT_ID = 'prj_zWktJanyuvcXyt8mzWXOmirWGe3O';

export const STAT_PERIODS = [7, 30, 90];

async function query(kind, params) {
  const url = new URL(`${API}/${kind}`);
  url.searchParams.set('projectId', PROJECT_ID);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.VERCEL_ANALYTICS_TOKEN}` },
    next: { revalidate: 300 },
  });
  if (!res.ok) throw new Error(`Vercel Web Analytics ${kind}: ${res.status}`);
  return (await res.json()).data;
}

/** Days from `days - 1` days ago to today, as UTC dates (the API's days run 00:00-24:00 UTC, i.e. 09:00-09:00 JST). */
function range(days, now = new Date()) {
  const until = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const since = new Date(until.getTime() - (days - 1) * 86400000);
  const iso = (d) => d.toISOString().slice(0, 10);
  const list = Array.from({ length: days }, (_, i) => iso(new Date(since.getTime() + i * 86400000)));
  return { since: iso(since), until: iso(until), list };
}

/** Totals, page views per day and the top pages, referrers, countries and devices for the last `days` days. */
export async function loadSiteStats(days) {
  if (!process.env.VERCEL_ANALYTICS_TOKEN) return { error: 'token' };
  const { since, until, list } = range(days);
  // Grouped by a dimension, an until date stops at 01:00 UTC of that day (checked 2026-12-18), so those
  // queries end now. Grouped by day, the count and the day list include the whole of `until`.
  const now = Date.now();
  const by = (dim, limit = 10) => query('aggregate', { since, until: now, by: dim, limit });
  try {
    // Visitors over the whole period are not the sum of daily visitors, so the total is its own query.
    const [total, perDay, pages, referrers, countries, devices] = await Promise.all([
      query('count', { since, until }),
      query('aggregate', { since, until, by: 'day' }),
      by('requestPath'),
      by('referrerHostname'),
      by('country'),
      by('deviceType', 5),
    ]);
    const byDate = new Map(perDay.map((r) => [String(r.timestamp).slice(0, 10), r]));
    const daily = list.map((d) => ({ date: d, pageviews: byDate.get(d)?.pageviews ?? 0, visitors: byDate.get(d)?.visitors ?? 0 }));
    return { since, until, daily, total, pages, referrers, countries, devices };
  } catch (e) {
    console.error(e);
    return { error: 'api' };
  }
}
