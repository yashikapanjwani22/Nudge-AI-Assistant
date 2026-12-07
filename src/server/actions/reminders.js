'use server';

import { refresh } from 'next/cache';
import { requireOnboardedUser } from '@/server/auth';
import { OPEN_REMINDER_STATUSES } from '@/server/queries/invoices';
import { createAdminClient } from '@/lib/supabase/admin';
import { draftReminders } from '@/lib/llm/draft-reminders';
import { editDistancePct } from '@/lib/reminders/edit-distance';
import { dateInTz } from '@/lib/dates';
import { reminderEditSchema, reminderIdSchema, reminderRegenerateSchema } from '@/lib/validation';
import { markReminderSentManually, sendReminderNow } from '@/server/services/sender';
import { track } from '@/lib/analytics/server';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';
const NOT_EDITABLE = 'This reminder has already been sent or cancelled.';

/** @typedef {{ ok: true, message?: string } | { ok: false, message: string }} ActionResult */

/**
 * Loads a reminder through the user's own client, so RLS proves ownership.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} reminderId
 */
async function loadOpenReminder(supabase, reminderId) {
  const { data, error } = await supabase
    .from('reminders')
    .select(
      'id, step, status, scheduled_for, original_body, invoices(invoice_number, amount, currency, due_date, payment_instructions, source, clients(name))',
    )
    .eq('id', reminderId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data && OPEN_REMINDER_STATUSES.includes(data.status) ? data : null;
}

/**
 * F6 – the user edits a draft before it goes out. Edit distance is measured against
 * the AI's original so we can tell whether drafts are usable as written.
 * @param {{ reminderId: string, subject: string, body: string }} input
 * @returns {Promise<ActionResult>}
 */
export async function updateReminderDraftAction(input) {
  const { supabase } = await requireOnboardedUser();
  const parsed = reminderEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid draft.' };
  const { reminderId, subject, body } = parsed.data;

  try {
    const reminder = await loadOpenReminder(supabase, reminderId);
    if (!reminder) return { ok: false, message: NOT_EDITABLE };

    const distance = editDistancePct(reminder.original_body ?? body, body);
    const { data, error } = await supabase
      .from('reminders')
      .update({ subject, body, edited: distance > 0, edit_distance_pct: distance })
      .eq('id', reminderId)
      .in('status', OPEN_REMINDER_STATUSES) // not sent in the meantime
      .select('id');
    if (error) throw new Error(error.message);
    if (!data.length) return { ok: false, message: NOT_EDITABLE };
  } catch (error) {
    console.error('[updateReminderDraftAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  refresh();
  return { ok: true };
}

/**
 * F5 – rewrite one reminder in a different tone. The new text becomes the new
 * "original" (edits are measured from what the AI last wrote).
 * @param {{ reminderId: string, tone: 'friendly' | 'balanced' | 'firm' }} input
 * @returns {Promise<ActionResult>}
 */
export async function regenerateReminderAction(input) {
  const { supabase, profile } = await requireOnboardedUser();
  const parsed = reminderRegenerateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Pick a tone.' };
  const { reminderId, tone } = parsed.data;

  try {
    const reminder = await loadOpenReminder(supabase, reminderId);
    if (!reminder) return { ok: false, message: NOT_EDITABLE };
    const inv = reminder.invoices;

    const { drafts } = await draftReminders(
      {
        tone,
        invoice: {
          invoiceNumber: inv.invoice_number,
          amount: Number(inv.amount),
          currency: inv.currency,
          dueDate: inv.due_date,
          paymentInstructions: inv.payment_instructions,
        },
        client: { name: inv.clients?.name ?? '' },
        sender: {
          fullName: profile.full_name,
          businessName: profile.business_name,
          allowPauseMention: profile.allow_pause_mention,
          allowLateFeeMention: profile.allow_late_fee_mention,
        },
        steps: [
          { step: reminder.step, sendDate: dateInTz(new Date(reminder.scheduled_for), profile.timezone) },
        ],
      },
      profile.id,
    );
    const [draft] = drafts;

    // original_body / ai_generated are not user-writable (they back the AI-quality
    // metrics), so this write uses the service role, scoped to the verified owner.
    const { data, error } = await createAdminClient()
      .from('reminders')
      .update({
        subject: draft.subject,
        body: draft.body,
        original_body: draft.body,
        ai_generated: draft.aiGenerated,
        tone,
        edited: false,
        edit_distance_pct: null,
      })
      .eq('id', reminderId)
      .eq('user_id', profile.id)
      .in('status', OPEN_REMINDER_STATUSES)
      .select('id');
    if (error) throw new Error(error.message);
    if (!data.length) return { ok: false, message: NOT_EDITABLE };

    track(
      'reminder_draft_regenerated',
      { id: profile.id, is_demo: profile.is_demo || inv.source === 'demo' },
      { step: reminder.step, new_tone: tone, ai_generated: draft.aiGenerated },
    );
    refresh();
    return draft.aiGenerated
      ? { ok: true }
      : { ok: true, message: 'The AI writer is busy, so this uses our standard wording for that tone.' };
  } catch (error) {
    console.error('[regenerateReminderAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

/** @param {unknown} reminderId */
const parseId = (reminderId) => reminderIdSchema.safeParse(reminderId);

/**
 * F6 – "Approve & send" through the user's Gmail.
 * @param {string} reminderId
 * @returns {Promise<ActionResult>}
 */
export async function approveAndSendAction(reminderId) {
  const { profile } = await requireOnboardedUser();
  const id = parseId(reminderId);
  if (!id.success) return { ok: false, message: GENERIC_ERROR };
  try {
    const result = await sendReminderNow(profile.id, id.data);
    refresh();
    return result;
  } catch (error) {
    console.error('[approveAndSendAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

/**
 * F3 manual mode – the user sent the email from their own mail app.
 * @param {string} reminderId
 * @returns {Promise<ActionResult>}
 */
export async function markSentManuallyAction(reminderId) {
  const { profile } = await requireOnboardedUser();
  const id = parseId(reminderId);
  if (!id.success) return { ok: false, message: GENERIC_ERROR };
  try {
    const result = await markReminderSentManually(profile.id, id.data);
    refresh();
    return result;
  } catch (error) {
    console.error('[markSentManuallyAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

/**
 * Skip one reminder (the rest of the sequence continues).
 * @param {string} reminderId
 * @returns {Promise<ActionResult>}
 */
export async function skipReminderAction(reminderId) {
  const { supabase } = await requireOnboardedUser();
  const id = parseId(reminderId);
  if (!id.success) return { ok: false, message: GENERIC_ERROR };
  const { data, error } = await supabase
    .from('reminders')
    .update({ status: 'skipped' })
    .eq('id', id.data)
    .in('status', OPEN_REMINDER_STATUSES)
    .select('id');
  if (error) {
    console.error('[skipReminderAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  if (!data.length) return { ok: false, message: NOT_EDITABLE };
  refresh();
  return { ok: true };
}
