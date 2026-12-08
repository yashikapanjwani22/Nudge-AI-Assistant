/**
 * Shared helpers for the SYNTHETIC cohort scripts. Run through the app loader:
 *   node --env-file=.env.local --import ./scripts/lib/app-loader.mjs scripts/cohort/<script>.mjs
 */
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { deleteAccount } from '@/server/services/account';

export const admin = createAdminClient();

/** Free-tier LLMs allow ~5 requests/minute per model: pace AI calls so the run measures the model, not the quota. */
const PACE_MS = Number(process.env.COHORT_PACE_MS ?? 13_000);
export const paceAi = () => new Promise((r) => setTimeout(r, PACE_MS));

/**
 * Signs in as a synthetic user through the normal password flow, so every query runs
 * under RLS exactly as in the app. A fresh random password is set each time, so none
 * is ever stored.
 * @param {string} userId
 */
export async function signInAs(userId) {
  const { data: u, error: getError } = await admin.auth.admin.getUserById(userId);
  if (getError || !isSynthetic(u.user))
    throw new Error(`refusing to sign in as non-synthetic user ${userId}`);
  const password = randomBytes(24).toString('base64url');
  const { error } = await admin.auth.admin.updateUserById(userId, { password });
  if (error) throw error;
  return signInWithPassword(u.user.email, password);
}

/** @param {string} email @param {string} password */
export async function signInWithPassword(email, password) {
  const client = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { persistSession: false },
    },
  );
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return client;
}

/** Both markers must agree before a script touches an account. */
export const isSynthetic = (user) => user?.app_metadata?.cohort === 'synthetic';

/**
 * Every synthetic account: profile flag AND auth marker.
 * @returns {Promise<Array<{ id: string, persona: string, email: string, created_at: string }>>}
 */
export async function listCohort() {
  const { data, error } = await admin.from('profiles').select('id').eq('is_synthetic', true);
  if (error) throw new Error(`profiles: ${error.message}`);
  const out = [];
  for (const { id } of data) {
    const { data: u } = await admin.auth.admin.getUserById(id);
    if (isSynthetic(u?.user)) {
      out.push({
        id,
        persona: u.user.app_metadata.persona,
        email: u.user.email,
        created_at: u.user.created_at,
      });
    }
  }
  return out;
}

/** Deletes every synthetic account and all its data, with the same code as "Delete my account". */
export async function deleteCohort() {
  const cohort = await listCohort();
  for (const { id } of cohort) await deleteAccount(id);
  return cohort.length;
}
