'use server';

import { requireUser } from '@/server/auth';
import { submitFeedback } from '@/server/services/profile';
import { feedbackSchema, formDataToObject, toFormError } from '@/lib/validation';

/**
 * F9 – 1–5 rating plus optional text, stored with the page it was sent from.
 * @param {import('@/lib/validation').FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<import('@/lib/validation').FormState>}
 */
export async function submitFeedbackAction(_prev, formData) {
  const { supabase, profile } = await requireUser();
  const values = formDataToObject(formData);
  const parsed = feedbackSchema.safeParse(values);
  if (!parsed.success) return toFormError(parsed.error, values);

  try {
    await submitFeedback(supabase, profile, parsed.data);
  } catch (error) {
    console.error('[submitFeedbackAction]', error);
    return { ok: false, message: 'Something went wrong on our side. Please try again.', values };
  }
  return { ok: true, message: 'Thanks! Every note is read.' };
}
