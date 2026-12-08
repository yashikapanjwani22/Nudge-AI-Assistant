import 'server-only';
import { OPEN_REMINDER_STATUSES } from '@/server/queries/invoices';
import { createAdminClient } from '@/lib/supabase/admin';
import { draftReminders } from '@/lib/llm/draft-reminders';
import { editDistancePct } from '@/lib/reminders/edit-distance';
import { dateInTz } from '@/lib/dates';
import { actorFor, track } from '@/lib/analytics/server';

/**
 * @typedef {import('@supabase/supabase-js').SupabaseClient} SupabaseClient
 * @typedef {import('@/server/auth').Profile} Profile
 */

/**
 * Loads a reminder through the user's own client, so RLS proves ownership.
 * @param {SupabaseClient} supabase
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
 * F6 – saves the user's edit of a draft. Edit distance is measured against the AI's
 * original, so we can tell whether drafts are usable as written.
 * @param {SupabaseClient} supabase user-scoped client
 * @param {{ reminderId: string, subject: string, body: string }} input validated
 * @returns {Promise<boolean>} false if it was sent or cancelled in the meantime
 */
export async function updateReminderDraft(supabase, { reminderId, subject, body }) {
  const reminder = await loadOpenReminder(supabase, reminderId);
  if (!reminder) return false;

  const distance = editDistancePct(reminder.original_body ?? body, body);
  const { data, error } = await supabase
    .from('reminders')
    .update({ subject, body, edited: distance > 0, edit_distance_pct: distance })
    .eq('id', reminderId)
    .in('status', OPEN_REMINDER_STATUSES) // not sent in the meantime
    .select('id');
  if (error) throw new Error(error.message);
  return data.length > 0;
}

/**
 * F5 – rewrites one reminder in a different tone. The new text becomes the new
 * "original" (edits are measured from what the AI last wrote).
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {{ reminderId: string, tone: 'friendly' | 'balanced' | 'firm' }} input validated
 * @returns {Promise<{ aiGenerated: boolean } | null>} null if no longer editable
 */
export async function regenerateReminder(supabase, profile, { reminderId, tone }) {
  const reminder = await loadOpenReminder(supabase, reminderId);
  if (!reminder) return null;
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
  if (!data.length) return null;

  track('reminder_draft_regenerated', actorFor(profile, inv.source), {
    step: reminder.step,
    new_tone: tone,
    ai_generated: draft.aiGenerated,
  });
  return { aiGenerated: draft.aiGenerated };
}
