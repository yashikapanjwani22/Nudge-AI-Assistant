import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { disconnectGmail } from '@/server/services/gmail-account';
import { deletePerson } from '@/lib/analytics/server';

const BUCKET = 'invoices';
const PAGE = 1000;

/** Removes every file in the user's private storage folder (uploads that were never saved too). */
async function deleteStorageFolder(userId) {
  const storage = createAdminClient().storage.from(BUCKET);
  for (;;) {
    const { data, error } = await storage.list(userId, { limit: PAGE });
    if (error) throw new Error(`list files: ${error.message}`);
    if (!data.length) return;
    const { error: removeError } = await storage.remove(data.map((f) => `${userId}/${f.name}`));
    if (removeError) throw new Error(`remove files: ${removeError.message}`);
    if (data.length < PAGE) return;
  }
}

/**
 * Deletes the account and everything in it. Order matters: things that need the
 * user's rows (the Gmail token to revoke, the file list) go first; deleting the auth
 * user then cascades to profiles, clients, invoices, reminders, feedback and the
 * encrypted Gmail token. llm_calls keep timing data only, with user_id set to null.
 * @param {string} userId
 */
export async function deleteAccount(userId) {
  await disconnectGmail(userId).catch((e) => console.error('[deleteAccount] gmail', e.message));
  await deleteStorageFolder(userId);
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) throw new Error(`delete user: ${error.message}`);
  deletePerson(userId);
}

const DEMO_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Removes anonymous demo accounts older than 7 days (DEMO DATA only: real accounts
 * are never is_demo). A few per run keeps the cron fast; it runs hourly.
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<{ demoAccountsDeleted: number }>}
 */
export async function deleteExpiredDemoAccounts({ limit = 20 } = {}) {
  const { data, error } = await createAdminClient()
    .from('profiles')
    .select('id')
    .eq('is_demo', true)
    .lt('created_at', new Date(Date.now() - DEMO_TTL_MS).toISOString())
    .limit(limit);
  if (error) throw new Error(`expired demo accounts: ${error.message}`);
  let demoAccountsDeleted = 0;
  for (const { id } of data) {
    try {
      // Belt and braces for a destructive job: only ever anonymous (never signed-in) users.
      const { data: auth } = await createAdminClient().auth.admin.getUserById(id);
      if (!auth?.user?.is_anonymous) continue;
      await deleteAccount(id);
      demoAccountsDeleted++;
    } catch (e) {
      console.error('[deleteExpiredDemoAccounts]', id, e instanceof Error ? e.message : e);
    }
  }
  return { demoAccountsDeleted };
}
