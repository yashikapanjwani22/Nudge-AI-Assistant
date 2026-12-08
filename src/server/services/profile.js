import 'server-only';
import { actorFor, track, updatePerson } from '@/lib/analytics/server';

/**
 * @typedef {import('@supabase/supabase-js').SupabaseClient} SupabaseClient
 * @typedef {import('@/server/auth').Profile} Profile
 * @typedef {import('zod').infer<typeof import('@/lib/validation').onboardingSchema>} OnboardingInput
 * @typedef {import('zod').infer<typeof import('@/lib/validation').feedbackSchema>} FeedbackInput
 */

/**
 * F2 – saves onboarding answers (already validated) as the signed-in user.
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {OnboardingInput} v
 */
export async function completeOnboarding(supabase, profile, v) {
  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: v.fullName,
      business_name: v.businessName ?? null,
      timezone: v.timeZone,
      default_tone: v.defaultTone,
      approval_mode: v.approvalMode,
      baseline_invoices_per_month: v.baselineInvoicesPerMonth,
      baseline_days_late: v.baselineDaysLate,
      current_invoice_tool: v.currentInvoiceTool,
      onboarded_at: new Date().toISOString(),
    })
    .eq('id', profile.id);
  if (error) throw new Error(`onboarding update failed: ${error.message}`);

  track('onboarding_completed', actorFor(profile), {
    baseline_days_late: v.baselineDaysLate,
    baseline_invoices_per_month: v.baselineInvoicesPerMonth,
    current_invoice_tool: v.currentInvoiceTool,
    default_tone: v.defaultTone,
  });
  updatePerson(profile.id, {
    set: {
      approval_mode: v.approvalMode,
      gmail_connected: profile.gmail_connected,
      baseline_days_late: v.baselineDaysLate,
    },
  });
}

/**
 * F9 – stores a 1–5 rating (already validated) with the page it was sent from.
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {FeedbackInput} v
 */
export async function submitFeedback(supabase, profile, { rating, text, page }) {
  const { error } = await supabase
    .from('feedback')
    .insert({ user_id: profile.id, rating, text: text ?? null, page });
  if (error) throw new Error(`feedback insert failed: ${error.message}`);
  track('feedback_submitted', actorFor(profile), { rating, has_text: Boolean(text) });
}
