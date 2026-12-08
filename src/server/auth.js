import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { io } from 'next/cache';
import { createClient } from '@/lib/supabase/server';

/**
 * @typedef {object} Profile
 * @property {string} id
 * @property {string | null} full_name
 * @property {string | null} business_name
 * @property {string} timezone
 * @property {'friendly'|'balanced'|'firm'} default_tone
 * @property {'review'|'auto'} approval_mode
 * @property {number[]} reminder_offsets
 * @property {boolean} heads_up_enabled
 * @property {boolean} allow_pause_mention
 * @property {boolean} allow_late_fee_mention
 * @property {boolean} gmail_connected
 * @property {string | null} gmail_email
 * @property {number | null} baseline_invoices_per_month
 * @property {number | null} baseline_days_late
 * @property {string | null} current_invoice_tool
 * @property {string | null} onboarded_at
 * @property {boolean} is_demo
 * @property {boolean} is_synthetic SYNTHETIC test account (scripts/cohort)
 */

/**
 * Data Access Layer entry point: the verified user id and their profile, or a
 * redirect to /login. Memoised per request with React `cache`.
 *
 * `getClaims()` verifies the session JWT (locally when the project uses asymmetric
 * signing keys), which is faster than a `getUser()` round trip. Every query still
 * runs through RLS, so the database enforces ownership regardless.
 */
export const requireUser = cache(async () => {
  // Per-user data is request-time by nature, and it reads the clock (JWT expiry,
  // "today" in the user's timezone). io() keeps it out of the prerendered shell.
  await io();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect('/login');

  const { data: profile, error } = await supabase.from('profiles').select('*').eq('id', userId).single();
  if (error || !profile) redirect('/login?error=auth');

  return { supabase, userId, profile: /** @type {Profile} */ (profile) };
});

/** Like requireUser, but also sends users who haven't finished onboarding to /onboarding. */
export async function requireOnboardedUser() {
  const ctx = await requireUser();
  if (!ctx.profile.onboarded_at) redirect('/onboarding');
  return ctx;
}
