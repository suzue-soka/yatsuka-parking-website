// Comma-separated addresses as a list.
export const addressList = (v) => String(v || '').split(',').map((a) => a.trim()).filter(Boolean);

// Each address once, whatever its letter case (the first spelling is kept).
export function uniqueAddresses(list) {
  const seen = new Set();
  return list.filter(Boolean).filter((a) => {
    const k = a.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
