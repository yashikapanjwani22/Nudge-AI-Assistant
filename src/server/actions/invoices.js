'use server';

import { redirect } from 'next/navigation';
import { refresh } from 'next/cache';
import { requireOnboardedUser } from '@/server/auth';
import {
  answerNudgeHelped,
  createInvoiceWithReminders,
  extractStoredInvoice,
  markInvoicePaid,
} from '@/server/services/invoices';
import { createSampleInvoice } from '@/server/services/demo';
import { dateInTz } from '@/lib/dates';
import {
  formDataToObject,
  invoiceSchema,
  markPaidSchema,
  nudgeHelpedSchema,
  pdfMetaSchema,
  pdfPathField,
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
  const meta = pdfMetaSchema.safeParse(values);
  // A path outside the user's own folder is never legitimate (RLS would also block reading it).
  if (!meta.success || (meta.data.pdfPath && !meta.data.pdfPath.startsWith(`${profile.id}/`))) {
    return { ok: false, message: GENERIC_ERROR, values };
  }
  const { pdfPath, extractionConfidence } = meta.data;

  let invoiceId;
  try {
    ({ invoiceId } = await createInvoiceWithReminders(
      supabase,
      profile,
      parsed.data,
      pdfPath ? { source: 'pdf', pdfPath, extractionConfidence } : { source: 'manual' },
    ));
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
  try {
    const result = await markInvoicePaid(supabase, profile, { invoiceId, paidOn });
    if (!result) return { ok: false, message: 'This invoice is already closed.' };
    refresh();
    return { ok: true, cancelled: result.cancelled };
  } catch (error) {
    console.error('[markInvoicePaidAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

/**
 * "Did Nudge help you get paid?" – the answer feeds the outcome metric.
 * @param {{ invoiceId: string, helped: boolean }} input
 */
export async function answerNudgeHelpedAction(input) {
  const { supabase, profile } = await requireOnboardedUser();
  const parsed = nudgeHelpedSchema.safeParse(input);
  if (!parsed.success) return { ok: false };

  try {
    await answerNudgeHelped(supabase, profile, parsed.data);
  } catch (error) {
    console.error('[answerNudgeHelpedAction]', error);
    return { ok: false };
  }
  refresh();
  return { ok: true };
}

/**
 * F4a – reads an invoice PDF the browser already uploaded to the user's private folder.
 * Never throws: on any failure the user is told to type the details in instead.
 * @param {string} pdfPath
 * @returns {Promise<import('@/server/services/invoices').ExtractResult>}
 */
export async function extractInvoiceAction(pdfPath) {
  const { supabase, profile } = await requireOnboardedUser();
  const path = pdfPathField.safeParse(pdfPath);
  if (!path.success || !path.data.startsWith(`${profile.id}/`))
    return { ok: false, message: 'Invalid file.' };

  return extractStoredInvoice(supabase, profile, path.data);
}
