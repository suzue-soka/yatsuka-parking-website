// Two-step login done (owner, 2026-12-13): the authenticator app (aal2), or for shops the 6-digit email code or a
// remembered device. The email step is recorded by the database, whose access token hook then adds
// "login_verified": true to the token (supabase/migrations/20261213000100_email_login_code.sql).
// Admin pages and admin data still need aal2.
export const isVerified = (claims) => Boolean(claims) && (claims.aal === 'aal2' || claims.login_verified === true);

// Shops (security audit finding 1, 2026-12-16): aal2 alone is not enough, because a session that has passed only
// the password could register its own authenticator app and reach aal2. A shop's session counts as verified only
// when the database recorded it: email code, remembered device, or an app registered after the email code
// (supabase/migrations/20261216000100_partner_app_after_email.sql).
export const isPartnerVerified = (claims) => Boolean(claims) && claims.login_verified === true;
