// Password rule (owner, 2026-12-23 "+++"): 12 characters or more, nothing else required. Supabase is set the
// same way (minimum length 12, no required characters) and refuses leaked passwords (HaveIBeenPwned).
// Before, Supabase also required lower + upper + digit + symbol and the page did not say so: ROOP's password
// was refused 9 times with "the link may have expired".
export const MIN_LENGTH = 12;

export const tooShort = (pw) => String(pw || '').length < MIN_LENGTH;

/**
 * Text for a refusal from supabase.auth.updateUser, so the shop reads the real reason.
 * t = appText(lang).password. Returns null when there is no error.
 */
export function passwordErrorText(t, error) {
  if (!error) return null;
  const code = error.code || '';
  if (code === 'weak_password') return (error.reasons || []).includes('pwned') ? t.pwned : t.weak;
  if (code === 'same_password') return t.same;
  if (code === 'session_not_found' || code === 'session_expired' || /session missing/i.test(error.message || '')) return t.noSession;
  return `${t.failed}${code ? ` (${code})` : ''}`;
}
