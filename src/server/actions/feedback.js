'use server';

import { requireUser } from '@/server/auth';
import { feedbackSchema, formDataToObject, toFormError } from '@/lib/validation';
import { track } from '@/lib/analytics/server';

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
  const { rating, text, page } = parsed.data;

  const { error } = await supabase
    .from('feedback')
    .insert({ user_id: profile.id, rating, text: text ?? null, page });
  if (error) {
    console.error('[submitFeedbackAction]', error);
    return { ok: false, message: 'Something went wrong on our side. Please try again.', values };
  }
  track('feedback_submitted', profile, { rating, has_text: Boolean(text) });
  return { ok: true, message: 'Thanks! Every note is read.' };
}
