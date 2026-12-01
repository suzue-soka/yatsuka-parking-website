// Full-sign (満車) count management (owner, 2026-12-01).
//
//   hourly capacity     = total spaces − cars that always enter − active monthly contracts
//   hourly spaces left  = hourly capacity − hourly cars inside
//   満車 (full)          when hourly spaces left ≤ 0
//
// * 300 spaces in total. Monthly contracts: 128 at most (a warning above that, not a block).
// * The accessible space (1) and the EV charging spaces (4) count as hourly spaces.
// * Times Car Share (2 cars), 鈴江's own car (1) and every active monthly contract (Park Direct) enter
//   even while the full sign is on. One space is therefore kept for each of them whether the car is
//   inside or not, which is why the number of monthly cars inside is not part of the formula; it is
//   shown for information only.
import { SITE } from './site.js';

export const TOTAL_SPACES = SITE.capacity;
export const MONTHLY_CAP = 128;
export const ALWAYS_ENTER = { timesCarShare: 2, ownCar: 1 };
export const ALWAYS_ENTER_TOTAL = ALWAYS_ENTER.timesCarShare + ALWAYS_ENTER.ownCar;

// A count typed in a form: whole number ≥ 0, or null when empty or not a number.
export function parseCount(v) {
  const s = String(v ?? '').trim();
  if (!/^\d{1,4}$/.test(s)) return null;
  return Number(s);
}

/**
 * contracts: active monthly contracts (cars). hourlyInside / monthlyInside: cars inside now.
 * Any of them may be null (not entered yet); the values that depend on it are then null.
 */
export function occupancy({ contracts = null, hourlyInside = null, monthlyInside = null } = {}) {
  const hourlyCapacity = contracts == null ? null : TOTAL_SPACES - ALWAYS_ENTER_TOTAL - contracts;
  const hourlyLeft = hourlyCapacity == null || hourlyInside == null ? null : hourlyCapacity - hourlyInside;
  return {
    hourlyCapacity,
    hourlyLeft,
    full: hourlyLeft == null ? null : hourlyLeft <= 0,
    overCap: contracts != null && contracts > MONTHLY_CAP,
    // Information only: contracted spaces with no car in them right now.
    monthlyAway: contracts == null || monthlyInside == null ? null : contracts - monthlyInside,
    monthlyOverContracts: contracts != null && monthlyInside != null && monthlyInside > contracts,
  };
}

// Where the counts come from. Today the admin types them (source 'manual'). When Amano's data can be
// read (Parking Web, from 2027-02-02), the import calls the database function
// record_parking_counts(p_hourly, p_monthly, p_at) with the server key; it writes the same row with
// source 'amano', and this screen needs no change.
export async function loadOccupancy(supabase) {
  const { data } = await supabase
    .from('parking_occupancy')
    .select('monthly_contracts, hourly_inside, monthly_inside, counts_at, counts_source')
    .eq('id', 1)
    .maybeSingle();
  return {
    contracts: data?.monthly_contracts ?? null,
    hourlyInside: data?.hourly_inside ?? null,
    monthlyInside: data?.monthly_inside ?? null,
    countsAt: data?.counts_at ?? null,
    source: data?.counts_source ?? 'manual',
  };
}
