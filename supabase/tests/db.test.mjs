/**
 * Database tests: every migration applied to an in-process Postgres (PGlite) that
 * mirrors a NEW Supabase project (no default grants, `auth.uid()` from the JWT claim).
 *
 *   npm run test:db
 *
 * Covers RLS/grants and the send guarantees: a reminder is claimed at most once,
 * paid invoices are never claimed, stuck sends are failed (not retried), one digest per day.
 */
import { before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const MIGRATIONS = new URL('../migrations/', import.meta.url);
const U1 = '11111111-1111-1111-1111-111111111111';
const U2 = '22222222-2222-2222-2222-222222222222';

/** @type {PGlite} */
let db;

/** Runs SQL as a Supabase role, with `auth.uid()` = uid. */
async function as(role, uid, sql, params) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false);`);
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
}
const service = (sql, params) => as('service_role', null, sql, params);
const user = (uid, sql, params) => as('authenticated', uid, sql, params);
const one = async (sql) => (await db.query(sql)).rows[0];

/** A fresh invoice for U1 with reminders at the given scheduled_for expressions. */
async function invoiceWithReminders(times, { status = 'unpaid', source = 'manual' } = {}) {
  const client = await one(
    `insert into public.clients (user_id, name, email) values ('${U1}', 'Acme', 'ap-${Math.random()}@acme.test') returning id`,
  );
  const inv = await one(
    `insert into public.invoices (user_id, client_id, invoice_number, amount, currency, due_date, source)
     values ('${U1}', '${client.id}', 'T-${Math.random().toString(36).slice(2, 8)}', 100, 'USD', current_date - 10, '${source}') returning id`,
  );
  for (const [step, at] of times.entries()) {
    await db.query(
      `insert into public.reminders (invoice_id, user_id, step, scheduled_for, subject, body, tone)
       values ($1, $2, $3, ${at}, 's', 'b', 'balanced')`,
      [inv.id, U1, step],
    );
  }
  if (status === 'paid')
    await db.query(`update public.invoices set status = 'paid', paid_at = now() where id = $1`, [inv.id]);
  return inv.id;
}

before(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated; create role service_role;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key, raw_user_meta_data jsonb default '{}'::jsonb);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create table storage.buckets (id text primary key, name text, public bool, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
    create function storage.foldername(name text) returns text[] language sql as $$ select string_to_array(name, '/') $$;
    grant usage on schema auth to anon, authenticated;
  `);
  for (const file of readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith('.sql'))
    .sort()) {
    await db.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }
  await db.exec(`insert into auth.users (id) values ('${U1}'), ('${U2}');`);
  await db.exec(`update public.profiles set timezone = 'UTC', onboarded_at = now()`);
});

describe('exactly-once sending', () => {
  test('a due reminder is claimed by exactly one of several concurrent runs', async () => {
    await db.exec(`update public.reminders set status = 'cancelled' where status = 'scheduled'`);
    await invoiceWithReminders([
      "now() - interval '1 hour'",
      "now() - interval '2 hours'",
      "now() + interval '1 day'",
    ]);
    const runs = await Promise.all(
      Array.from({ length: 5 }, () => service('select id from public.claim_due_reminders(50)')),
    );
    const ids = runs.flatMap((r) => r.rows.map((x) => x.id));
    assert.equal(ids.length, 2, 'both due rows claimed, the future one not');
    assert.equal(new Set(ids).size, ids.length, 'no row claimed twice');
    assert.equal((await one(`select count(*)::int n from public.reminders where status = 'sending'`)).n, 2);
  });

  test('reminders of paid invoices are never claimed', async () => {
    await db.exec(
      `update public.reminders set status = 'cancelled' where status in ('scheduled', 'sending')`,
    );
    const id = await invoiceWithReminders(["now() - interval '1 hour'"], { status: 'paid' });
    assert.equal((await service('select * from public.claim_due_reminders(50)')).rows.length, 0);
    assert.equal(
      (await one(`select status from public.reminders where invoice_id = '${id}'`)).status,
      'cancelled',
    );
  });

  test('a user approval claims once; a double click or a second tab gets nothing', async () => {
    const inv = await invoiceWithReminders(["now() + interval '1 day'"]);
    const { id } = await one(`select id from public.reminders where invoice_id = '${inv}'`);
    await db.query(`update public.reminders set status = 'pending_approval' where id = $1`, [id]);
    const sql = 'select id from public.claim_reminder_for_send($1, $2)';
    const [a, b] = await Promise.all([service(sql, [id, U1]), service(sql, [id, U1])]);
    assert.equal(a.rows.length + b.rows.length, 1);
    assert.equal((await service(sql, [id, U2])).rows.length, 0, "another user can't claim it");
  });

  test('another user can never claim my reminder', async () => {
    const inv = await invoiceWithReminders(["now() + interval '1 day'"]);
    const { id } = await one(`select id from public.reminders where invoice_id = '${inv}'`);
    assert.equal(
      (await service('select id from public.claim_reminder_for_send($1, $2)', [id, U2])).rows.length,
      0,
    );
    assert.equal((await one(`select status from public.reminders where id = '${id}'`)).status, 'scheduled');
  });

  test('a send stuck in "sending" is failed, not retried', async () => {
    await db.exec(
      `update public.reminders set claimed_at = now() - interval '1 hour' where status = 'sending'`,
    );
    const stuck = (await one(`select count(*)::int n from public.reminders where status = 'sending'`)).n;
    assert.ok(stuck > 0);
    assert.equal((await service(`select public.fail_stuck_reminders('15 minutes') n`)).rows[0].n, stuck);
    assert.equal(
      (await service('select * from public.claim_due_reminders(50)')).rows.length,
      0,
      'failed rows are not reclaimed',
    );
  });

  test('users cannot call the claim functions or write delivery fields', async () => {
    await assert.rejects(user(U1, 'select * from public.claim_due_reminders(5)'), /permission denied/);
    await assert.rejects(
      user(U1, `select * from public.claim_reminder_for_send('${U1}', '${U1}')`),
      /permission denied/,
    );
    await assert.rejects(user(U1, 'update public.reminders set sent_at = now()'), /permission denied/);
    await assert.rejects(user(U1, 'select * from public.gmail_credentials'), /permission denied/);
    await assert.rejects(
      user(U1, `update public.profiles set gmail_connected = true where id = '${U1}'`),
      /permission denied/,
    );
  });

  test('auto-send requires a connected Gmail (constraint)', async () => {
    await assert.rejects(
      db.query(`update public.profiles set approval_mode = 'auto' where id = '${U1}'`),
      /auto_needs_gmail/,
    );
  });
});

describe('daily digest', () => {
  test('due only with pending reminders, never for demo users, once per local day', async () => {
    await db.exec(`update public.profiles set digest_last_sent_on = null, timezone = 'Pacific/Kiritimati'`);
    // UTC+14: local hour >= 8 isn't guaranteed at test time, so pick the zone where it is.
    const tz = (
      await one(`select tz from (values ('UTC'),('Pacific/Kiritimati'),('Pacific/Pago_Pago'),('Asia/Tokyo'),('America/New_York'))
      v(tz) where extract(hour from now() at time zone tz) between 8 and 22 limit 1`)
    ).tz;
    await db.query(`update public.profiles set timezone = $1`, [tz]);
    const inv = await invoiceWithReminders(["now() + interval '1 day'"]);
    await db.query(`update public.reminders set status = 'pending_approval' where invoice_id = $1`, [inv]);
    await db.query(`update public.profiles set is_demo = true where id = $1`, [U2]);

    const due = (await service('select * from public.users_due_for_digest()')).rows;
    assert.deepEqual(
      due.map((r) => r.user_id),
      [U1],
    );
    const { local_date: localDate } = due[0];
    const mark = 'select public.mark_digest_sent($1, $2) won';
    const [a, b] = await Promise.all([service(mark, [U1, localDate]), service(mark, [U1, localDate])]);
    assert.equal([a.rows[0].won, b.rows[0].won].filter(Boolean).length, 1, 'exactly one run wins the digest');
    assert.equal((await service('select * from public.users_due_for_digest()')).rows.length, 0);
  });

  test('synthetic accounts are never sent a digest, and users cannot flag themselves', async () => {
    await db.query(
      `update public.profiles set digest_last_sent_on = null, is_synthetic = true where id = $1`,
      [U1],
    );
    assert.equal((await service('select * from public.users_due_for_digest()')).rows.length, 0);
    await assert.rejects(
      user(U2, `update public.profiles set is_synthetic = true where id = '${U2}'`),
      /permission denied/,
    );
    await db.query(`update public.profiles set is_synthetic = false where id = $1`, [U1]);
  });
});

describe('row-level security', () => {
  test("users see only their own invoices and can't attach reminders to others' invoices", async () => {
    assert.equal((await user(U2, 'select * from public.invoices')).rows.length, 0);
    assert.ok((await user(U1, 'select * from public.invoices')).rows.length > 0);
    const { id } = await one(`select id from public.invoices where user_id = '${U1}' limit 1`);
    await assert.rejects(
      user(
        U2,
        `insert into public.reminders (invoice_id, user_id, step, scheduled_for, subject, body, tone)
                values ('${id}', '${U2}', 3, now(), 's', 'b', 'firm')`,
      ),
      /row-level security/,
    );
    await assert.rejects(as('anon', null, 'select * from public.invoices'), /permission denied/);
  });

  test('demo invoices are excluded from dashboard stats', async () => {
    await db.exec(`delete from public.invoices`);
    await invoiceWithReminders([], { source: 'demo' });
    assert.equal((await user(U1, 'select * from public.dashboard_stats()')).rows.length, 0);
  });
});
