// Full-sign (満車) count management (owner, 2026-12-01).
//
//   hourly capacity     = total spaces − monthly contracts (Park Direct) − Times Car Share cars − 鈴江's cars
//   hourly spaces left  = hourly capacity − hourly cars inside
//   満車 (full)          when hourly spaces left ≤ 0
//
// * 300 spaces in total. Monthly contracts: 128 at most (a warning above that, not a block).
// * The accessible space (1) and the EV charging spaces (4) count as hourly spaces.
// * Times Car Share (2 cars today; its own contract with 鈴江, the number can change), 鈴江's own car (1)
//   and every active monthly contract (Park Direct, 128 at most) enter even while the full sign is on:
//   131 cars today. Each of the three numbers is entered separately (owner, 2026-12-01). One space is therefore kept for each of them whether the car is
//   inside or not.
// * The count available is all cars inside (owner, 2026-12-01), so
//   hourly cars inside = all cars inside − monthly, Times and 鈴江 cars inside.
import { SITE } from './site.js';

export const TOTAL_SPACES = SITE.capacity;
export const MONTHLY_CAP = 128;
// Numbers shown until the admin saves others.
export const DEFAULT_TIMES_CARS = 2;
export const DEFAULT_OWN_CARS = 1;

// A count typed in a form: whole number ≥ 0, or null when empty or not a number.
export function parseCount(v) {
  const s = String(v ?? '').trim();
  if (!/^\d{1,4}$/.test(s)) return null;
  return Number(s);
}

/**
 * contracts: active monthly contracts at Park Direct (cars). timesCars: Times Car Share cars.
 * ownCars: 鈴江's own cars. totalInside: every car inside now.
 * reservedInside: the cars inside that enter even when full (monthly contract cars, the Times Car
 * Share cars and 鈴江's own car). Hourly cars inside = totalInside − reservedInside.
 * Any of them may be null (not entered yet); the values that depend on it are then null.
 */
export function occupancy({ contracts = null, timesCars = DEFAULT_TIMES_CARS, ownCars = DEFAULT_OWN_CARS, totalInside = null, reservedInside = null } = {}) {
  // Every car that enters even when full: one space is kept for each.
  const reserved = contracts == null || timesCars == null || ownCars == null ? null : contracts + timesCars + ownCars;
  const hourlyCapacity = reserved == null ? null : TOTAL_SPACES - reserved;
  const hourlyInside = totalInside == null || reservedInside == null ? null : totalInside - reservedInside;
  const hourlyLeft = hourlyCapacity == null || hourlyInside == null ? null : hourlyCapacity - hourlyInside;
  return {
    reserved,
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
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  return {
    contracts: data?.monthly_contracts ?? null,
    timesCars: data?.times_cars ?? DEFAULT_TIMES_CARS,
    ownCars: data?.own_cars ?? DEFAULT_OWN_CARS,
    // The table keeps hourly cars and the other cars separately; the screen works with the total.
    totalInside: data?.hourly_inside == null || data?.monthly_inside == null ? null : data.hourly_inside + data.monthly_inside,
    reservedInside: data?.monthly_inside ?? null,
    countsAt: data?.counts_at ?? null,
    source: data?.counts_source ?? 'manual',
  };
}
