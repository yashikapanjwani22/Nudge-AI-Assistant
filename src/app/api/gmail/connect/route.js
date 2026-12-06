import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { GMAIL_STATE_COOKIE as STATE_COOKIE, gmailAuthUrl } from '@/server/gmail';

/**
 * Starts the Gmail (gmail.send) consent flow. A random `state`, bound to the signed-in
 * user in an httpOnly cookie, protects the callback against CSRF and session mix-ups.
 * @param {Request} request
 */
export async function GET(request) {
  const origin = new URL(request.url).origin;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.redirect(new URL('/login?next=/settings', origin));

  const state = randomBytes(24).toString('base64url');
  const response = NextResponse.redirect(
    gmailAuthUrl(
      `${origin}/api/gmail/callback`,
      state,
      /** @type {string | undefined} */ (data.claims.email),
    ),
  );
  response.cookies.set(STATE_COOKIE, `${state}.${userId}`, {
    httpOnly: true,
    secure: origin.startsWith('https://'),
    sameSite: 'lax', // sent on Google's top-level redirect back to us
    path: '/api/gmail',
    maxAge: 600,
  });
  return response;
}
