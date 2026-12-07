import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { safeEqual } from '@/lib/crypto';
import { GMAIL_STATE_COOKIE as STATE_COOKIE, exchangeGmailCode } from '@/server/gmail';
import { saveGmailConnection } from '@/server/services/gmail-account';
import { track, updatePerson } from '@/lib/analytics/server';

const KNOWN_ERRORS = new Set([
  'access_denied',
  'missing_scope',
  'no_refresh_token',
  'no_verified_email',
  'state',
]);

/**
 * Google redirects here after consent. Verifies state + user, stores the encrypted
 * refresh token and sends the user back to Settings with the outcome.
 * @param {import('next/server').NextRequest} request
 */
export async function GET(request) {
  const url = new URL(request.url);
  /** @type {string | undefined} */
  let userId;
  const back = (/** @type {string} */ result) => {
    if (userId) {
      if (result === 'connected') {
        track('gmail_connected', { id: userId });
        updatePerson(userId, { set: { gmail_connected: true } });
      } else track('gmail_connect_failed', { id: userId }, { reason: result });
    }
    const response = NextResponse.redirect(new URL(`/settings?gmail=${result}`, url.origin));
    response.cookies.delete({ name: STATE_COOKIE, path: '/api/gmail' });
    return response;
  };

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  userId = data?.claims?.sub;

  const googleError = url.searchParams.get('error');
  if (googleError) return back(googleError === 'access_denied' ? 'access_denied' : 'error');
  const [state, stateUser] = (request.cookies.get(STATE_COOKIE)?.value ?? '').split('.');
  const code = url.searchParams.get('code');
  if (
    !userId ||
    !code ||
    !state ||
    stateUser !== userId ||
    !safeEqual(state, url.searchParams.get('state') ?? '')
  ) {
    return back('state');
  }

  try {
    const grant = await exchangeGmailCode(code, `${url.origin}/api/gmail/callback`);
    await saveGmailConnection(userId, grant);
    return back('connected');
  } catch (e) {
    const reason = e instanceof Error ? e.message : '';
    console.error('[gmail callback]', reason);
    return back(KNOWN_ERRORS.has(reason) ? reason : 'error');
  }
}
