import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { decryptSecret, encryptSecret } from '@/lib/crypto';
import { GmailAuthError, gmailAccessToken, revokeGmail } from '@/server/gmail';

/**
 * The user's Gmail connection. `gmail_credentials` has no user policies, so all of
 * this runs with the service role, always filtered by the user id the caller verified.
 */

/** @param {string} userId @param {{ refreshToken: string, email: string }} grant */
export async function saveGmailConnection(userId, { refreshToken, email }) {
  const admin = createAdminClient();
  const { error } = await admin.from('gmail_credentials').upsert({
    user_id: userId,
    refresh_token_enc: encryptSecret(refreshToken),
    created_at: new Date().toISOString(),
  });
  if (error) throw new Error(`store gmail credentials: ${error.message}`);
  const { error: profileError } = await admin
    .from('profiles')
    .update({ gmail_connected: true, gmail_email: email })
    .eq('id', userId);
  if (profileError) throw new Error(`update profile: ${profileError.message}`);
}

/**
 * Removes the token (revoking it at Google unless it's already dead) and falls back to
 * Review mode: auto-send without Gmail is impossible (DB constraint `auto_needs_gmail`).
 * @param {string} userId @param {{ revoke?: boolean }} [opts]
 */
export async function disconnectGmail(userId, { revoke = true } = {}) {
  const admin = createAdminClient();
  if (revoke) {
    const { data } = await admin
      .from('gmail_credentials')
      .select('refresh_token_enc')
      .eq('user_id', userId)
      .maybeSingle();
    if (data) {
      try {
        await revokeGmail(decryptSecret(data.refresh_token_enc));
      } catch {
        // undecryptable (key rotated): nothing to revoke, still delete it
      }
    }
  }
  await admin.from('gmail_credentials').delete().eq('user_id', userId);
  const { error } = await admin
    .from('profiles')
    .update({ gmail_connected: false, gmail_email: null, approval_mode: 'review' })
    .eq('id', userId);
  if (error) throw new Error(`update profile: ${error.message}`);
}

/**
 * Fresh access token for sending. If Google says the grant is gone, the connection
 * is removed so the UI shows "Connect Gmail" again, and GmailAuthError is rethrown.
 * @param {string} userId
 */
export async function gmailAccessTokenFor(userId) {
  const { data, error } = await createAdminClient()
    .from('gmail_credentials')
    .select('refresh_token_enc')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new GmailAuthError('Gmail is not connected');
  try {
    return await gmailAccessToken(decryptSecret(data.refresh_token_enc));
  } catch (e) {
    if (e instanceof GmailAuthError) await disconnectGmail(userId, { revoke: false });
    throw e;
  }
}
