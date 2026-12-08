import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { GmailAuthError, GmailSendError, sendGmail } from '@/server/gmail';
import { gmailAccessTokenFor } from '@/server/services/gmail-account';
import { actorFor, track } from '@/lib/analytics/server';
import { dateInTz, diffDays } from '@/lib/dates';

/**
 * Reminder delivery. Exactly-once rests on one rule: a reminder can only be sent by
 * whoever moved it to `sending` (claim_due_reminders / claim_reminder_for_send are
 * atomic UPDATE … RETURNING with SKIP LOCKED). Every later write is guarded by
 * `status = 'sending'`. A send whose outcome is unknown (network error/timeout) is
 * marked failed, never retried, because a retry could deliver the email twice.
 */

/** No more than one reminder per invoice per day (deliverability, PRD §9). */
const MIN_GAP_MS = 20 * 60 * 60 * 1000;
const RETRY_DELAY_MS = 60 * 60 * 1000;

/**
 * @typedef {{ id: string, invoice_id: string, user_id: string, step: number, subject: string, body: string, edited: boolean, edit_distance_pct: number | null }} ClaimedReminder
 * @typedef {{ id: string, full_name: string | null, business_name: string | null, timezone: string, approval_mode: 'review' | 'auto', gmail_connected: boolean, gmail_email: string | null, is_demo: boolean, is_synthetic?: boolean }} SenderProfile
 * @typedef {{ id: string, source: string, due_date: string, clients: { name: string, email: string } | null }} SenderInvoice
 * @typedef {{ sent: number, pendingApproval: number, skipped: number, deferred: number, failed: number, retryLater: number }} TickCounts
 */

const db = () => createAdminClient();

/**
 * Analytics for a reminder that went out (any channel).
 * @param {ClaimedReminder} reminder
 * @param {Pick<SenderProfile, 'id' | 'timezone' | 'is_demo' | 'is_synthetic'>} profile
 * @param {Pick<SenderInvoice, 'source' | 'due_date'>} invoice
 * @param {'gmail' | 'manual'} channel
 */
function trackSent(reminder, profile, invoice, channel) {
  track('reminder_sent', actorFor(profile, invoice.source), {
    step: reminder.step,
    channel,
    days_overdue: diffDays(invoice.due_date, dateInTz(new Date(), profile.timezone)),
    edited: reminder.edited,
  });
}

/**
 * The user approved this text (Approve & send, or "I sent it"): feeds the AI-quality metric.
 * @param {ClaimedReminder} reminder
 * @param {Pick<SenderProfile, 'id' | 'is_demo' | 'is_synthetic'>} profile
 * @param {Pick<SenderInvoice, 'source'>} invoice
 * @param {'gmail' | 'manual'} channel
 */
function trackApproved(reminder, profile, invoice, channel) {
  track('reminder_approved', actorFor(profile, invoice.source), {
    step: reminder.step,
    edited: reminder.edited,
    edit_distance_pct: reminder.edit_distance_pct,
    channel,
  });
}

/** Writes the outcome of a claimed reminder, only while it is still ours. */
async function settle(id, fields) {
  const { error } = await db().from('reminders').update(fields).eq('id', id).eq('status', 'sending');
  if (error) console.error('[sender] settle', id, error.message);
}

/**
 * Sends one claimed reminder through Gmail and records the outcome.
 * @param {ClaimedReminder} reminder
 * @param {SenderProfile} profile
 * @param {SenderInvoice} invoice
 * @param {Map<string, Promise<string>>} [tokens] access-token cache for this run
 * @returns {Promise<'sent' | 'pending_approval' | 'failed' | 'retry'>}
 */
async function deliver(reminder, profile, invoice, tokens = new Map()) {
  try {
    if (!profile.gmail_email || !invoice.clients?.email)
      throw new GmailSendError('Missing sender or client address', 400);
    if (!tokens.has(profile.id)) tokens.set(profile.id, gmailAccessTokenFor(profile.id));
    const accessToken = await tokens.get(profile.id);
    await sendGmail(accessToken, {
      from: profile.gmail_email,
      fromName: profile.full_name || profile.business_name,
      to: invoice.clients.email,
      toName: invoice.clients.name,
      subject: reminder.subject,
      body: reminder.body,
    });
    await settle(reminder.id, {
      status: 'sent',
      channel: 'gmail',
      sent_at: new Date().toISOString(),
      error: null,
    });
    trackSent(reminder, profile, invoice, 'gmail');
    return 'sent';
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (e instanceof GmailAuthError) {
      // Not sent. Hand it back to the user, who can reconnect Gmail or send it by hand.
      await settle(reminder.id, {
        status: 'pending_approval',
        error: 'Gmail is disconnected. Reconnect it in Settings, or send this one yourself.',
      });
      return 'pending_approval';
    }
    if (e instanceof GmailSendError && e.retryable) {
      // Google answered with an error, so nothing went out: safe to try again later.
      await settle(reminder.id, {
        status: 'scheduled',
        scheduled_for: new Date(Date.now() + RETRY_DELAY_MS).toISOString(),
        error: message,
      });
      return 'retry';
    }
    console.error('[sender] send failed', reminder.id, message);
    await settle(reminder.id, { status: 'failed', error: message.slice(0, 500) });
    return 'failed';
  }
}

/**
 * Cron entry point: claims due reminders and either sends them (auto mode + Gmail)
 * or moves them to `pending_approval` (review mode, or no Gmail).
 * @param {{ limit?: number }} [opts]
 * @returns {Promise<TickCounts & { claimed: number, stuck: number }>}
 */
export async function processDueReminders({ limit = 50 } = {}) {
  const admin = db();
  const { data: stuck } = await admin.rpc('fail_stuck_reminders', { p_older_than: '15 minutes' });
  const { data: claimed, error } = await admin.rpc('claim_due_reminders', { p_limit: limit });
  if (error) throw new Error(`claim_due_reminders: ${error.message}`);
  /** @type {TickCounts} */
  const counts = { sent: 0, pendingApproval: 0, skipped: 0, deferred: 0, failed: 0, retryLater: 0 };
  /** @type {ClaimedReminder[]} */
  const rows = claimed ?? [];
  if (!rows.length) return { claimed: 0, stuck: stuck ?? 0, ...counts };

  const invoiceIds = [...new Set(rows.map((r) => r.invoice_id))];
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const [{ data: invoices }, { data: profiles }, { data: recent }] = await Promise.all([
    admin.from('invoices').select('id, source, due_date, clients(name, email)').in('id', invoiceIds),
    admin
      .from('profiles')
      .select(
        'id, full_name, business_name, timezone, approval_mode, gmail_connected, gmail_email, is_demo, is_synthetic',
      )
      .in('id', userIds),
    admin
      .from('reminders')
      .select('invoice_id')
      .in('invoice_id', invoiceIds)
      .eq('status', 'sent')
      .gte('sent_at', new Date(Date.now() - MIN_GAP_MS).toISOString()),
  ]);
  const invoiceById = new Map((invoices ?? []).map((i) => [i.id, /** @type {SenderInvoice} */ (i)]));
  const profileById = new Map((profiles ?? []).map((p) => [p.id, /** @type {SenderProfile} */ (p)]));
  const touched = new Set((recent ?? []).map((r) => r.invoice_id));
  const tokens = new Map();

  // Highest step first, so if two steps of one invoice fall due together the later one wins.
  for (const reminder of rows.sort((a, b) => b.step - a.step)) {
    const invoice = invoiceById.get(reminder.invoice_id);
    const profile = profileById.get(reminder.user_id);

    if (!invoice || !profile) {
      await settle(reminder.id, { status: 'skipped', error: 'invoice or profile missing' });
      counts.skipped++;
    } else if (invoice.source === 'demo' || profile.is_demo) {
      // DEMO DATA is never emailed, but shows the approval step so the demo feels real.
      await settle(reminder.id, { status: 'pending_approval' });
      counts.pendingApproval++;
    } else if (touched.has(reminder.invoice_id)) {
      await settle(reminder.id, {
        status: 'scheduled',
        scheduled_for: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      });
      counts.deferred++;
    } else if (profile.approval_mode === 'auto' && profile.gmail_connected) {
      touched.add(reminder.invoice_id);
      const outcome = await deliver(reminder, profile, invoice, tokens);
      if (outcome === 'sent') counts.sent++;
      else if (outcome === 'pending_approval') counts.pendingApproval++;
      else if (outcome === 'retry') counts.retryLater++;
      else counts.failed++;
    } else {
      touched.add(reminder.invoice_id);
      await settle(reminder.id, { status: 'pending_approval' });
      counts.pendingApproval++;
    }
  }
  return { claimed: rows.length, stuck: stuck ?? 0, ...counts };
}

/**
 * Claims one reminder for an explicit user action. Null if it's already been sent,
 * cancelled, claimed by someone else, or the invoice is closed.
 * @param {string} userId @param {string} reminderId
 * @returns {Promise<ClaimedReminder | null>}
 */
async function claimForUser(userId, reminderId) {
  const { data, error } = await db().rpc('claim_reminder_for_send', {
    p_reminder_id: reminderId,
    p_user_id: userId,
  });
  if (error) throw new Error(`claim_reminder_for_send: ${error.message}`);
  return data?.[0] ?? null;
}

/**
 * "Approve & send": the user's click is the approval; the claim makes a double click
 * (or two tabs) send once.
 * @param {string} userId @param {string} reminderId
 * @returns {Promise<{ ok: true } | { ok: false, message: string }>}
 */
export async function sendReminderNow(userId, reminderId) {
  const admin = db();
  const { data: profile } = await admin
    .from('profiles')
    .select(
      'id, full_name, business_name, timezone, approval_mode, gmail_connected, gmail_email, is_demo, is_synthetic',
    )
    .eq('id', userId)
    .single();
  if (!profile?.gmail_connected)
    return { ok: false, message: 'Connect Gmail in Settings first, or send it yourself.' };

  const reminder = await claimForUser(userId, reminderId);
  if (!reminder) return { ok: false, message: 'This reminder has already been sent or cancelled.' };

  const { data: invoice } = await admin
    .from('invoices')
    .select('id, source, due_date, clients(name, email)')
    .eq('id', reminder.invoice_id)
    .single();
  if (!invoice || invoice.source === 'demo' || profile.is_demo) {
    await settle(reminder.id, { status: 'pending_approval' });
    return { ok: false, message: 'Sample invoices are never emailed. Add a real invoice to send reminders.' };
  }

  const outcome = await deliver(reminder, profile, /** @type {SenderInvoice} */ (invoice));
  if (outcome === 'sent') {
    trackApproved(reminder, profile, invoice, 'gmail');
    return { ok: true };
  }
  if (outcome === 'pending_approval')
    return { ok: false, message: 'Gmail is disconnected. Reconnect it in Settings.' };
  if (outcome === 'retry')
    return { ok: false, message: 'Gmail is busy right now. We’ll try again in an hour.' };
  return { ok: false, message: 'Gmail couldn’t send this email. Please send it yourself.' };
}

/**
 * "I sent it": the user emailed it themselves (manual mode). Same claim, so it can't
 * also be sent by the cron afterwards.
 * @param {string} userId @param {string} reminderId
 */
export async function markReminderSentManually(userId, reminderId) {
  const reminder = await claimForUser(userId, reminderId);
  if (!reminder) return { ok: false, message: 'This reminder has already been sent or cancelled.' };
  await settle(reminder.id, {
    status: 'sent',
    channel: 'manual',
    sent_at: new Date().toISOString(),
    error: null,
  });

  const admin = db();
  const [{ data: profile }, { data: invoice }] = await Promise.all([
    admin.from('profiles').select('id, timezone, is_demo, is_synthetic').eq('id', userId).single(),
    admin.from('invoices').select('source, due_date').eq('id', reminder.invoice_id).single(),
  ]);
  if (profile && invoice) {
    trackApproved(reminder, profile, invoice, 'manual');
    trackSent(reminder, profile, invoice, 'manual');
  }
  return { ok: true };
}
