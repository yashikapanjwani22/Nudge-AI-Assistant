import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeNextPath } from '@/lib/redirect';
import { actorFor, track, updatePerson } from '@/lib/analytics/server';

/**
 * OAuth (PKCE) callback for "Sign in with Google".
 * Exchanges the code for a session and sends first-time users to onboarding.
 * @param {Request} request
 */
export async function GET(request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = safeNextPath(url.searchParams.get('next'));

  if (!code) return NextResponse.redirect(new URL('/login?error=missing_code', url.origin));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL('/login?error=auth', url.origin));

  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarded_at, is_demo, is_synthetic')
    .eq('id', data.user.id)
    .single();

  // First sign-in: the account was created moments ago (Supabase sets both on sign-up).
  const { id, created_at: createdAt, last_sign_in_at: lastSignIn } = data.user;
  if (lastSignIn && Math.abs(Date.parse(lastSignIn) - Date.parse(createdAt)) < 60_000) {
    track('sign_up_completed', actorFor({ id, ...profile }), { method: 'google' });
    updatePerson(id, { setOnce: { signup_date: createdAt } });
  }

  const destination = profile?.onboarded_at ? next : '/onboarding';
  return NextResponse.redirect(new URL(destination, url.origin));
}
