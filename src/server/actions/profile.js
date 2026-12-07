'use server';

import { redirect } from 'next/navigation';
import { refresh } from 'next/cache';
import { requireOnboardedUser, requireUser } from '@/server/auth';
import { disconnectGmail } from '@/server/services/gmail-account';
import { deleteAccount } from '@/server/services/account';
import { track, updatePerson } from '@/lib/analytics/server';
import {
  deleteAccountSchema,
  formDataToObject,
  onboardingSchema,
  settingsSchema,
  toFormError,
} from '@/lib/validation';

const GENERIC_ERROR = 'Something went wrong on our side. Please try again.';

/**
 * Auto-send needs a connected Gmail (also a DB constraint). Returns a field error or null.
 * @param {'review'|'auto'} mode
 * @param {{ gmail_connected: boolean }} profile
 */
function approvalModeError(mode, profile) {
  return mode === 'auto' && !profile.gmail_connected
    ? {
        ok: false,
        message: 'Connect Gmail first to turn on auto-send.',
        fieldErrors: { approvalMode: ['Connect Gmail first to turn on auto-send.'] },
      }
    : null;
}

/**
 * F2 – finish onboarding.
 * @param {import('@/lib/validation').FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<import('@/lib/validation').FormState>}
 */
export async function completeOnboardingAction(_prev, formData) {
  const { supabase, profile } = await requireUser();
  if (profile.onboarded_at) redirect('/dashboard');

  const values = formDataToObject(formData);
  const parsed = onboardingSchema.safeParse(values);
  if (!parsed.success) return toFormError(parsed.error, values);
  const v = parsed.data;

  const modeError = approvalModeError(v.approvalMode, profile);
  if (modeError) return { ...modeError, values };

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
  if (error) {
    console.error('[completeOnboardingAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  track('onboarding_completed', profile, {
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
  redirect('/dashboard?welcome=1');
}

/**
 * Settings → profile and reminder defaults.
 * @param {import('@/lib/validation').FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<import('@/lib/validation').FormState>}
 */
export async function updateSettingsAction(_prev, formData) {
  const { supabase, profile } = await requireOnboardedUser();

  const values = formDataToObject(formData);
  const parsed = settingsSchema.safeParse(values);
  if (!parsed.success) return toFormError(parsed.error, values);
  const v = parsed.data;

  const modeError = approvalModeError(v.approvalMode, profile);
  if (modeError) return { ...modeError, values };

  const { error } = await supabase
    .from('profiles')
    .update({
      full_name: v.fullName,
      business_name: v.businessName ?? null,
      timezone: v.timeZone,
      default_tone: v.defaultTone,
      approval_mode: v.approvalMode,
      reminder_offsets: v.reminderOffsets,
      heads_up_enabled: v.headsUpEnabled,
      allow_pause_mention: v.allowPauseMention,
      allow_late_fee_mention: v.allowLateFeeMention,
    })
    .eq('id', profile.id);
  if (error) {
    console.error('[updateSettingsAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  updatePerson(profile.id, { set: { approval_mode: v.approvalMode } });
  refresh();
  return { ok: true, message: 'Settings saved. New invoices will use them.' };
}

/**
 * F3 – disconnect Gmail: revokes the grant at Google, deletes the token and switches
 * back to Review mode (manual sending keeps working).
 * @returns {Promise<{ ok: boolean, message?: string }>}
 */
export async function disconnectGmailAction() {
  const { profile } = await requireOnboardedUser();
  try {
    await disconnectGmail(profile.id);
  } catch (error) {
    console.error('[disconnectGmailAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  updatePerson(profile.id, { set: { gmail_connected: false, approval_mode: 'review' } });
  refresh();
  return { ok: true };
}

/**
 * Delete my account: Gmail access revoked, files removed, every row deleted (cascade).
 * Irreversible, so it needs the typed confirmation "DELETE".
 * @param {import('@/lib/validation').FormState} _prev
 * @param {FormData} formData
 * @returns {Promise<import('@/lib/validation').FormState>}
 */
export async function deleteAccountAction(_prev, formData) {
  const { supabase, profile } = await requireUser();
  const values = formDataToObject(formData);
  const parsed = deleteAccountSchema.safeParse(values);
  if (!parsed.success) return toFormError(parsed.error, values);

  try {
    await deleteAccount(profile.id);
  } catch (error) {
    console.error('[deleteAccountAction]', error);
    return { ok: false, message: GENERIC_ERROR };
  }
  // The user no longer exists; this just clears the session cookies.
  await supabase.auth.signOut().catch(() => {});
  redirect('/account-deleted');
}
