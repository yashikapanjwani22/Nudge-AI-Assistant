'use server';

import { redirect } from 'next/navigation';
import { refresh } from 'next/cache';
import { requireOnboardedUser } from '@/server/auth';
import { createInvoiceWithReminders } from '@/server/services/invoices';
import { createSampleInvoice } from '@/server/services/demo';
import { OPEN_REMINDER_STATUSES } from '@/server/queries/invoices';
import { dateInTz } from '@/lib/dates';
import {
  formDataToObject,
  invoiceSchema,
  markPaidSchema,
  nudgeHelpedSchema,
  toFormError,
} from '@/lib/validation';

const GENERIC_ERROR = 'Something went wrong on our side. Your data is safe. Please try again.';

/**
 * F4b – add an invoice by hand. Used with useActionState.
 * @param {import('@/lib/validation').FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<import('@/lib/validation').FormState>}
 */
export async function createInvoiceAction(_prev, formData) {
  const { supabase, profile } = await requireOnboardedUser();

  const values = formDataToObject(formData);
  const parsed = invoiceSchema.safeParse(values);
  if (!parsed.success) return toFormError(parsed.error, values);

  let invoiceId;
  try {
    ({ invoiceId } = await createInvoiceWithReminders(supabase, profile, parsed.data, { source: 'manual' }));
  } catch (error) {
    console.error('[createInvoiceAction]', error);
    return { ok: false, message: GENERIC_ERROR, values };
  }
  redirect(`/invoices/${invoiceId}?created=1`);
}

/** F10 – one click creates a DEMO DATA invoice with its reminder sequence. */
export async function createSampleInvoiceAction() {
  const { supabase, profile } = await requireOnboardedUser();
  let invoiceId;
  try {
    ({ invoiceId } = await createSampleInvoice(supabase, profile));
  } catch (error) {
    console.error('[createSampleInvoiceAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  redirect(`/invoices/${invoiceId}?created=1`);
}

/**
 * F7 – mark paid. The database trigger cancels every reminder not yet sent,
 * so no code path can send a reminder for a paid invoice.
 * @param {{ invoiceId: string, paidOn: string }} input
 * @returns {Promise<{ ok: true, cancelled: number } | { ok: false, message: string }>}
 */
export async function markInvoicePaidAction(input) {
  const { supabase, profile } = await requireOnboardedUser();
  const parsed = markPaidSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: 'Pick a valid payment date.' };

  const { invoiceId, paidOn } = parsed.data;
  if (paidOn > dateInTz(new Date(), profile.timezone)) {
    return { ok: false, message: 'The payment date can’t be in the future.' };
  }

  const { count } = await supabase
    .from('reminders')
    .select('id', { count: 'exact', head: true })
    .eq('invoice_id', invoiceId)
    .in('status', OPEN_REMINDER_STATUSES);

  const { data, error } = await supabase
    .from('invoices')
    .update({ status: 'paid', paid_at: `${paidOn}T12:00:00Z` })
    .eq('id', invoiceId)
    .eq('status', 'unpaid')
    .select('id');
  if (error) {
    console.error('[markInvoicePaidAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  if (!data.length) return { ok: false, message: 'This invoice is already closed.' };

  refresh();
  return { ok: true, cancelled: count ?? 0 };
}

/**
 * "Did Nudge help you get paid?" – the answer feeds the outcome metric.
 * @param {{ invoiceId: string, helped: boolean }} input
 */
export async function answerNudgeHelpedAction(input) {
  const { supabase } = await requireOnboardedUser();
  const parsed = nudgeHelpedSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  const { error } = await supabase
    .from('invoices')
    .update({ nudge_helped: parsed.data.helped })
    .eq('id', parsed.data.invoiceId)
    .eq('status', 'paid');
  if (error) console.error('[answerNudgeHelpedAction]', error);

  refresh();
  return { ok: !error };
}
