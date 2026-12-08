'use server';

import { refresh } from 'next/cache';
import { requireOnboardedUser } from '@/server/auth';
import { OPEN_REMINDER_STATUSES } from '@/server/queries/invoices';
import { reminderEditSchema, reminderIdSchema, reminderRegenerateSchema } from '@/lib/validation';
import { markReminderSentManually, sendReminderNow } from '@/server/services/sender';
import { regenerateReminder, updateReminderDraft } from '@/server/services/reminders';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';
const NOT_EDITABLE = 'This reminder has already been sent or cancelled.';

/** @typedef {{ ok: true, message?: string } | { ok: false, message: string }} ActionResult */

/**
 * F6 – the user edits a draft before it goes out.
 * @param {{ reminderId: string, subject: string, body: string }} input
 * @returns {Promise<ActionResult>}
 */
export async function updateReminderDraftAction(input) {
  const { supabase } = await requireOnboardedUser();
  const parsed = reminderEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Invalid draft.' };

  try {
    if (!(await updateReminderDraft(supabase, parsed.data))) return { ok: false, message: NOT_EDITABLE };
  } catch (error) {
    console.error('[updateReminderDraftAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  refresh();
  return { ok: true };
}

/**
 * F5 – rewrite one reminder in a different tone.
 * @param {{ reminderId: string, tone: 'friendly' | 'balanced' | 'firm' }} input
 * @returns {Promise<ActionResult>}
 */
export async function regenerateReminderAction(input) {
  const { supabase, profile } = await requireOnboardedUser();
  const parsed = reminderRegenerateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Pick a tone.' };

  try {
    const result = await regenerateReminder(supabase, profile, parsed.data);
    if (!result) return { ok: false, message: NOT_EDITABLE };
    refresh();
    return result.aiGenerated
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
