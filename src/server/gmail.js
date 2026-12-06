import 'server-only';
import { requireEnv } from '@/lib/env';
import { buildRawEmail } from '@/lib/email/mime';

/**
 * Gmail over plain REST (no googleapis SDK: ~100 kB less, and we need 3 endpoints).
 * Scope is `gmail.send` only: Nudge can send as the user but can never read their mail.
 */

export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
/** httpOnly cookie holding the OAuth `state` during the consent round-trip. */
export const GMAIL_STATE_COOKIE = 'nudge_gmail_oauth';
const SCOPES = ['openid', 'email', GMAIL_SEND_SCOPE];

/** The refresh token is no longer valid (revoked, expired, password change): the user must reconnect. */
export class GmailAuthError extends Error {
  name = 'GmailAuthError';
}

/**
 * A send that Google definitely rejected (we got an HTTP error back), so retrying can't duplicate it.
 * `retryable` is true for 429/5xx.
 */
export class GmailSendError extends Error {
  name = 'GmailSendError';
  /** @param {string} message @param {number} status */
  constructor(message, status) {
    super(message);
    this.status = status;
    this.retryable = status === 429 || status >= 500;
  }
}

const oauthEnv = () => requireEnv('Gmail', ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET']);

/** @param {string} redirectUri @param {string} state @param {string} [loginHint] */
export function gmailAuthUrl(redirectUri, state, loginHint) {
  const params = new URLSearchParams({
    client_id: oauthEnv().GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES.join(' '),
    access_type: 'offline', // we need a refresh token for scheduled sends
    prompt: 'consent', // …which Google only returns on an explicit consent
    include_granted_scopes: 'false',
    state,
  });
  if (loginHint) params.set('login_hint', loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

/**
 * @param {string} code @param {string} redirectUri
 * @returns {Promise<{ refreshToken: string, email: string }>}
 */
export async function exchangeGmailCode(code, redirectUri) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = oauthEnv();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`token exchange failed: ${data.error ?? res.status}`);
  if (
    !String(data.scope ?? '')
      .split(' ')
      .includes(GMAIL_SEND_SCOPE)
  )
    throw new Error('missing_scope');
  if (!data.refresh_token) throw new Error('no_refresh_token');

  // The id_token came straight from Google over TLS in this server-to-server call,
  // so reading its payload without re-verifying the signature is safe here.
  const claims = JSON.parse(
    Buffer.from(String(data.id_token).split('.')[1] ?? '', 'base64url').toString() || '{}',
  );
  if (!claims.email || claims.email_verified === false) throw new Error('no_verified_email');
  return { refreshToken: data.refresh_token, email: String(claims.email).toLowerCase() };
}

/** @param {string} refreshToken @returns {Promise<string>} access token */
export async function gmailAccessToken(refreshToken) {
  const { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } = oauthEnv();
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      grant_type: 'refresh_token',
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => ({}));
  if (data.error === 'invalid_grant' || data.error === 'unauthorized_client') {
    throw new GmailAuthError(`Gmail access was revoked (${data.error})`);
  }
  if (!res.ok || !data.access_token)
    throw new GmailSendError(`token refresh failed: ${data.error ?? res.status}`, res.status || 500);
  return data.access_token;
}

/**
 * Sends one plain-text email as the user. Resolves with Gmail's message id.
 * A network error/timeout is rethrown as-is: the email may or may not have gone out.
 * @param {string} accessToken
 * @param {Parameters<typeof buildRawEmail>[0]} message
 */
export async function sendGmail(accessToken, message) {
  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ raw: buildRawEmail(message) }),
    signal: AbortSignal.timeout(20_000),
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) throw new GmailAuthError('Gmail rejected the access token');
  if (!res.ok)
    throw new GmailSendError(
      `Gmail send failed (${res.status}): ${data.error?.message ?? 'unknown'}`,
      res.status,
    );
  return /** @type {string} */ (data.id);
}

/** Best effort: tells Google to drop the grant. @param {string} refreshToken */
export async function revokeGmail(refreshToken) {
  await fetch('https://oauth2.googleapis.com/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: refreshToken }), // in the body, so it never lands in URL logs
    signal: AbortSignal.timeout(10_000),
  }).catch(() => {});
}
