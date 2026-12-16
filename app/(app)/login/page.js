import { redirect } from 'next/navigation';
import { createClient, getClaims } from '@/lib/supabase/server';
import LoginClient from './LoginClient';
import { isVerified } from '@/lib/login-verified';
import { safeNext } from '@/lib/safe-next';

export const dynamic = 'force-dynamic';


// Already signed in: skip the login form. Fully verified (2-step done) → straight to the page;
// password done but 2-step pending → the 2-step screen. /portal sends admins on to /admin.
export default async function LoginPage({ searchParams }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const claims = await getClaims(supabase);
  if (claims) {
    const next = safeNext(sp?.next);
    if (isVerified(claims)) redirect(next || '/portal');
    redirect(`/login/mfa${next ? `?next=${encodeURIComponent(next)}` : ''}`);
  }
  return <LoginClient />;
}
