/**
 * Sends the existing SYNTHETIC cohort to the analytics provider by rebuilding its
 * events from the database, with their original timestamps. Use it when the cohort
 * ran before analytics was configured (as on 2026-12-07): no re-run, no AI quota,
 * and the events match the recorded run exactly.
 *
 *   npm run cohort:backfill
 *
 * Every event is marked `backfilled: true` and `is_synthetic: true`. Event ids are
 * derived from the row ids, so running it twice doesn't double-count in PostHog.
 * Not rebuilt (no row records them): reminder_draft_regenerated, dashboard_viewed,
 * invoice_upload_started. Mixpanel's /track only accepts events from the last 5 days.
 */
import { createHash } from 'node:crypto';
import { analyticsProvider, publicEnv } from '@/lib/env';
import { APP_VERSION, amountUsdBucket, cleanProps, toUsd } from '@/lib/analytics/shared';
import { diffDays } from '@/lib/dates';
import * as posthog from '@/lib/analytics/providers/posthog';
import * as mixpanel from '@/lib/analytics/providers/mixpanel';
import { PERSONAS } from './model.mjs';
import { admin, listCohort } from './lib.mjs';

const name = analyticsProvider();
if (!name) {
  console.info('No analytics provider configured (set NEXT_PUBLIC_POSTHOG_KEY). Nothing sent.');
  process.exit(1);
}
const provider = { posthog, mixpanel }[name];

/** Deterministic UUID from a key, so re-sends are de-duplicated. */
const uuidFor = (key) => {
  const h = createHash('sha1').update(key).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

const cohort = await listCohort();
if (!cohort.length) {
  console.info('No synthetic cohort found.');
  process.exit(1);
}
const ids = cohort.map((c) => c.id);
const q = async (build) => {
  const { data, error } = await build;
  if (error) throw new Error(error.message);
  return data;
};
const [profiles, invoices, reminders, feedback, llm] = await Promise.all([
  q(admin.from('profiles').select('*').in('id', ids)),
  q(
    admin
      .from('invoices')
      .select(
        'id, user_id, source, status, currency, amount, due_date, issue_date, created_at, paid_at, nudge_helped',
      )
      .in('user_id', ids),
  ),
  q(
    admin
      .from('reminders')
      .select(
        'id, invoice_id, user_id, step, status, channel, tone, ai_generated, edited, edit_distance_pct, sent_at',
      )
      .in('user_id', ids),
  ),
  q(admin.from('feedback').select('id, user_id, rating, text, created_at').in('user_id', ids)),
  q(
    admin
      .from('llm_calls')
      .select('id, user_id, kind, provider, latency_ms, success, created_at')
      .in('user_id', ids),
  ),
]);
const profileById = new Map(profiles.map((p) => [p.id, p]));
const invoiceById = new Map(invoices.map((i) => [i.id, i]));

let sent = 0;
/** @param {string} event @param {string} userId @param {string} at ISO time @param {string} key @param {object} props */
async function emit(event, userId, at, key, props) {
  await provider.capture({
    event,
    distinctId: userId,
    time: Date.parse(at),
    insertId: uuidFor(`${event}:${key}`),
    properties: {
      ...cleanProps(props),
      app_version: APP_VERSION,
      environment: publicEnv.NEXT_PUBLIC_APP_ENV,
      is_demo: false,
      is_synthetic: true,
      origin: 'server',
      backfilled: true,
    },
  });
  sent++;
}

for (const c of cohort) {
  const p = profileById.get(c.id);
  await provider.setPerson(c.id, {
    set: {
      is_synthetic: true,
      persona: PERSONAS[c.persona]?.label ?? c.persona,
      approval_mode: p.approval_mode,
    },
    setOnce: { signup_date: c.created_at },
  });
  await emit('sign_up_completed', c.id, c.created_at, c.id, { method: 'synthetic' });
  if (p.onboarded_at) {
    await emit('onboarding_completed', c.id, p.onboarded_at, c.id, {
      baseline_days_late: p.baseline_days_late,
      baseline_invoices_per_month: p.baseline_invoices_per_month,
      current_invoice_tool: p.current_invoice_tool,
      default_tone: p.default_tone,
    });
  }
}
for (const l of llm.filter((x) => x.kind === 'extract')) {
  await emit('invoice_extracted', l.user_id, l.created_at, String(l.id), {
    success: l.success,
    provider: l.success ? l.provider : undefined,
    reason: l.success ? undefined : 'error',
    latency_ms: l.latency_ms,
  });
}
for (const i of invoices) {
  await emit('invoice_added', i.user_id, i.created_at, i.id, {
    source: i.source,
    currency: i.currency,
    amount_usd_bucket: amountUsdBucket(toUsd(Number(i.amount), i.currency)),
    days_until_due: diffDays(i.created_at.slice(0, 10), i.due_date),
    reminder_offsets_customized: false,
  });
}
for (const r of reminders) {
  const inv = invoiceById.get(r.invoice_id);
  await emit('reminder_draft_generated', r.user_id, inv.created_at, r.id, {
    step: r.step,
    tone: r.tone,
    provider: r.ai_generated ? 'gemini' : 'template',
  });
  if (r.status === 'sent' && r.sent_at) {
    await emit('reminder_approved', r.user_id, r.sent_at, r.id, {
      step: r.step,
      edited: r.edited,
      edit_distance_pct: r.edit_distance_pct,
      channel: r.channel,
    });
    await emit('reminder_sent', r.user_id, r.sent_at, r.id, {
      step: r.step,
      channel: r.channel,
      days_overdue: diffDays(inv.due_date, r.sent_at.slice(0, 10)),
      edited: r.edited,
    });
  }
}
for (const i of invoices.filter((x) => x.status === 'paid' && x.paid_at)) {
  const paidOn = i.paid_at.slice(0, 10);
  await emit('invoice_marked_paid', i.user_id, i.paid_at, i.id, {
    days_to_paid: diffDays(i.issue_date ?? i.created_at.slice(0, 10), paidOn),
    days_late: Math.max(0, diffDays(i.due_date, paidOn)),
    reminders_sent_before_paid: reminders.filter((r) => r.invoice_id === i.id && r.status === 'sent').length,
    amount_usd_bucket: amountUsdBucket(toUsd(Number(i.amount), i.currency)),
    nudge_helped: i.nudge_helped,
  });
}
for (const f of feedback) {
  await emit('feedback_submitted', f.user_id, f.created_at, f.id, {
    rating: f.rating,
    has_text: Boolean(f.text),
  });
}
console.info(`Sent ${sent} events for ${cohort.length} synthetic users to ${name} (backfilled: true).`);
