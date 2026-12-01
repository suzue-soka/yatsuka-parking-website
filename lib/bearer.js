import { timingSafeEqual } from 'node:crypto';

/** True when the request carries "Authorization: Bearer <value of env var name>". False when the variable is not set. */
export function bearerOk(request, name) {
  const secret = (process.env[name] || '').trim();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
