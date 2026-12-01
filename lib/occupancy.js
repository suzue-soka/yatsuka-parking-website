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
//   inside or not.
// * The count available is all cars inside (owner, 2026-12-01), so
//   hourly cars inside = all cars inside − monthly, Times and 鈴江 cars inside.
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
 * contracts: active monthly contracts (cars). totalInside: every car inside now.
 * reservedInside: the cars inside that enter even when full (monthly contract cars, the Times Car
 * Share cars and 鈴江's own car). Hourly cars inside = totalInside − reservedInside.
 * Any of them may be null (not entered yet); the values that depend on it are then null.
 */
export function occupancy({ contracts = null, totalInside = null, reservedInside = null } = {}) {
  const hourlyCapacity = contracts == null ? null : TOTAL_SPACES - ALWAYS_ENTER_TOTAL - contracts;
  const hourlyInside = totalInside == null || reservedInside == null ? null : totalInside - reservedInside;
  const hourlyLeft = hourlyCapacity == null || hourlyInside == null ? null : hourlyCapacity - hourlyInside;
  const reserved = contracts == null ? null : contracts + ALWAYS_ENTER_TOTAL;
  return {
    hourlyCapacity,
    hourlyInside,
    hourlyLeft,
    full: hourlyLeft == null ? null : hourlyLeft <= 0,
    overCap: contracts != null && contracts > MONTHLY_CAP,
    // Information only: spaces kept for monthly, Times and 鈴江 cars with no such car in them now.
    reservedAway: reserved == null || reservedInside == null ? null : reserved - reservedInside,
    reservedOver: reserved != null && reservedInside != null && reservedInside > reserved,
    // More monthly cars than cars: the two numbers cannot both be right.
    inconsistent: hourlyInside != null && hourlyInside < 0,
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
    // The table keeps hourly cars and the other cars separately; the screen works with the total.
    totalInside: data?.hourly_inside == null || data?.monthly_inside == null ? null : data.hourly_inside + data.monthly_inside,
    reservedInside: data?.monthly_inside ?? null,
    countsAt: data?.counts_at ?? null,
    source: data?.counts_source ?? 'manual',
  };
}
