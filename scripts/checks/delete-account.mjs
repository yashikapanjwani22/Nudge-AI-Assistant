/**
 * Live check of "Delete my account" against the real Supabase project, using a
 * throwaway anonymous user (never a real account):
 *   1. sign in anonymously and create a client, invoice, reminder, feedback row and a stored PDF
 *   2. run the same deleteAccount() the Settings button runs
 *   3. confirm the auth user, every row and every file are gone
 *
 *   node --env-file=.env.local --import ./scripts/lib/app-loader.mjs scripts/checks/delete-account.mjs
 */
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { createAdminClient } from '@/lib/supabase/admin';
import { deleteAccount } from '@/server/services/account';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const user = createClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
  auth: { persistSession: false },
});
const admin = createAdminClient();

const { data: auth, error: signInError } = await user.auth.signInAnonymously();
if (signInError) throw signInError;
const uid = auth.user.id;
console.info('throwaway user', uid.slice(0, 8));

const one = async (q) => {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
};
const client = await one(
  user
    .from('clients')
    .insert({ user_id: uid, name: 'SYNTHETIC', email: 'del@nudge.test' })
    .select('id')
    .single(),
);
const invoice = await one(
  user
    .from('invoices')
    .insert({
      user_id: uid,
      client_id: client.id,
      invoice_number: 'DEL-1',
      amount: 10,
      currency: 'USD',
      due_date: '2026-12-31',
      source: 'manual',
    })
    .select('id')
    .single(),
);
await one(
  user.from('reminders').insert({
    invoice_id: invoice.id,
    user_id: uid,
    step: 1,
    scheduled_for: '2026-12-31T09:00:00Z',
    subject: 's',
    body: 'b',
    tone: 'balanced',
  }),
);
await one(user.from('feedback').insert({ user_id: uid, rating: 3, page: '/' }));
const pdf = new Blob(['%PDF-1.4\n%SYNTHETIC\n'], { type: 'application/pdf' });
await one(user.storage.from('invoices').upload(`${uid}/a.pdf`, pdf, { contentType: 'application/pdf' }));
await one(user.storage.from('invoices').upload(`${uid}/b.pdf`, pdf, { contentType: 'application/pdf' }));

const count = async (table, col = 'user_id') =>
  (await admin.from(table).select('*', { count: 'exact', head: true }).eq(col, uid)).count;
const files = async () => (await admin.storage.from('invoices').list(uid)).data?.length ?? 0;

assert.equal(await count('invoices'), 1);
assert.equal(await count('feedback'), 1);
assert.equal(await files(), 2);
console.info('before: 1 invoice, 1 reminder, 1 feedback, 2 files');

await deleteAccount(uid);

const { data: gone } = await admin.auth.admin.getUserById(uid);
assert.equal(gone?.user ?? null, null, 'auth user deleted');
for (const t of ['clients', 'invoices', 'reminders', 'feedback']) assert.equal(await count(t), 0, t);
assert.equal(await count('profiles', 'id'), 0, 'profiles');
assert.equal(await files(), 0, 'storage');
console.info('PASS: auth user, profile, clients, invoices, reminders, feedback and files all deleted');
