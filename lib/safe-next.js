// Where to go after the login (security audit finding 3, 2026-12-16): a path on this site only.
// Starts with one '/', then only URL path/query characters: no '//', no backslash, no tab or other control
// character (browsers read '/\evil.example' and '/<tab>/evil.example' as another site).
export const safeNext = (next) =>
  typeof next === 'string' && /^\/(?![/\\])[A-Za-z0-9\-._~/?=&%#+,;:@!$'()*]*$/.test(next) ? next : null;
