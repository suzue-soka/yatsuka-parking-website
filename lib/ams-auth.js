// Bearer check for the office-PC and Gmail-script endpoints under /api/ams (AMS_INGEST_SECRET, set by the
// owner in Vercel; the same value is stored on the office PC and in the Gmail script) — owner, 2026-12-02.
import { timingSafeEqual } from 'node:crypto';

export function amsAuthorized(request) {
  const secret = (process.env.AMS_INGEST_SECRET || '').trim();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get('authorization') || '');
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
