import { z } from 'zod';
import { isValidTimeZone } from './dates.js';

/**
 * zod schemas shared by client forms (instant feedback) and server actions (the real check).
 * Inputs arrive as FormData strings, so numbers are coerced and checkboxes are 'on' | absent.
 */

export const TONES = /** @type {const} */ (['friendly', 'balanced', 'firm']);
export const APPROVAL_MODES = /** @type {const} */ (['review', 'auto']);
export const CURRENCIES = /** @type {const} */ ([
  'USD',
  'EUR',
  'GBP',
  'INR',
  'CAD',
  'AUD',
  'NZD',
  'SGD',
  'AED',
  'CHF',
  'JPY',
  'ZAR',
  'BRL',
  'MXN',
  'SEK',
  'NOK',
  'DKK',
  'PLN',
]);
export const INVOICE_TOOLS = /** @type {const} */ ([
  'Word / Google Docs / PDF',
  'Spreadsheet',
  'QuickBooks',
  'Xero',
  'FreshBooks',
  'Wave',
  'Zoho Invoice',
  'Stripe / PayPal invoices',
  'Other',
]);

const isoDate = z.iso.date({ error: 'Pick a date' });
const checkbox = z.preprocess((v) => v === 'on' || v === true || v === 'true', z.boolean());
const optionalText = (max) =>
  z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().max(max).optional(),
  );

const timeZone = z.string().refine(isValidTimeZone, 'Pick a valid timezone');

// ── profile ────────────────────────────────────────────────────────────────
const profileFields = {
  fullName: z.string().trim().min(1, 'Tell us your name').max(120),
  businessName: optionalText(120),
  timeZone,
  defaultTone: z.enum(TONES),
  approvalMode: z.enum(APPROVAL_MODES),
};

export const onboardingSchema = z.object({
  ...profileFields,
  baselineInvoicesPerMonth: z.coerce.number().int().min(0).max(1000),
  baselineDaysLate: z.coerce.number().int().min(0).max(365),
  currentInvoiceTool: z.enum(INVOICE_TOOLS),
});

/** Which fields belong to each onboarding screen (for per-step client validation). */
export const ONBOARDING_STEPS = [
  ['fullName', 'businessName', 'timeZone'],
  ['defaultTone', 'approvalMode'],
  ['baselineInvoicesPerMonth', 'baselineDaysLate', 'currentInvoiceTool'],
];

// Empty boxes mean "step off", so drop them before coercion (Number('') would be 0).
const offsetsField = z.preprocess(
  (v) => (Array.isArray(v) ? v.filter((x) => x !== '' && x != null) : v),
  z
    .array(z.coerce.number().int().min(-30).max(90))
    .min(1, 'Keep at least one reminder')
    .max(3)
    .refine((a) => a.every((v, i) => i === 0 || v > a[i - 1]), 'Reminder days must go up, e.g. 0, 7, 14'),
);

export const settingsSchema = z.object({
  ...profileFields,
  reminderOffsets: offsetsField,
  headsUpEnabled: checkbox,
  allowPauseMention: checkbox,
  allowLateFeeMention: checkbox,
});

// ── invoices ───────────────────────────────────────────────────────────────
export const invoiceSchema = z
  .object({
    clientName: z.string().trim().min(1, 'Who is this invoice for?').max(200),
    clientEmail: z.email('Enter a valid email').trim().toLowerCase().max(320),
    invoiceNumber: z.string().trim().min(1, 'Add the invoice number').max(64),
    amount: z.preprocess(
      (v) => (v === '' ? undefined : v), // blank → "Enter an amount", not "must be more than 0"
      z.coerce.number({ error: 'Enter an amount' }).positive('Amount must be more than 0').max(1e11),
    ),
    currency: z.enum(CURRENCIES),
    issueDate: z.preprocess((v) => (v === '' ? undefined : v), isoDate.optional()),
    dueDate: isoDate,
    paymentInstructions: optionalText(1000),
    reminderOffsets: offsetsField,
    headsUp: checkbox,
  })
  .refine((v) => !v.issueDate || v.issueDate <= v.dueDate, {
    path: ['dueDate'],
    message: 'Due date can’t be before the issue date',
  });

export const markPaidSchema = z.object({
  invoiceId: z.uuid(),
  paidOn: isoDate,
});

export const nudgeHelpedSchema = z.object({
  invoiceId: z.uuid(),
  helped: z.boolean(),
});

/** Uploaded PDFs live at `{userId}/{uuid}.pdf` in the private `invoices` bucket. */
export const PDF_MAX_BYTES = 5 * 1024 * 1024; // matches the bucket's file_size_limit
const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
export const pdfPathField = z.string().regex(new RegExp(`^${UUID}/${UUID}\\.pdf$`), 'Invalid file');

/** Optional extras the invoice form sends when it was prefilled from a PDF. */
export const pdfMetaSchema = z.object({
  pdfPath: z.preprocess((v) => (v === '' ? undefined : v), pdfPathField.optional()),
  extractionConfidence: z.preprocess(
    (v) => {
      if (typeof v !== 'string' || !v) return undefined;
      try {
        return JSON.parse(v);
      } catch {
        return null; // → validation error
      }
    },
    z.record(z.string().max(40), z.number().min(0).max(1)).optional(),
  ),
});

/** Draft edits from the reminder editor. */
export const reminderEditSchema = z.object({
  reminderId: z.uuid(),
  subject: z.string().trim().min(1, 'Add a subject').max(200),
  body: z.string().trim().min(1, 'The email can’t be empty').max(5000),
});

export const reminderIdSchema = z.uuid();

export const reminderRegenerateSchema = z.object({
  reminderId: z.uuid(),
  tone: z.enum(TONES),
});

export const feedbackSchema = z.object({
  rating: z.coerce.number().int().min(1, 'Pick a rating.').max(5),
  text: z
    .string()
    .trim()
    .max(2000, 'Keep it under 2000 characters.')
    .transform((v) => v || undefined)
    .optional(),
  page: z.string().max(200).regex(/^\//).catch('/'),
});

/** Typed confirmation for account deletion. */
export const deleteAccountSchema = z.object({
  confirm: z.literal('DELETE', 'Type DELETE to confirm.'),
});

/**
 * Reads a FormData into a plain object. Keys ending in [] become arrays.
 * @param {FormData} formData
 */
export function formDataToObject(formData) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [key, value] of formData.entries()) {
    if (key.startsWith('$ACTION')) continue; // React internals
    if (key.endsWith('[]')) {
      const k = key.slice(0, -2);
      out[k] = [.../** @type {unknown[]} */ (out[k] ?? []), value];
    } else {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Standard shape returned by form server actions and consumed by useActionState.
 * `values` echoes the submitted fields so inputs keep what the user typed (React resets forms after an action).
 * @typedef {{ ok: boolean, message?: string, fieldErrors?: Record<string, string[] | undefined>, values?: Record<string, any> }} FormState
 */

/** @param {z.ZodError} error @param {Record<string, any>} [values] @returns {FormState} */
export function toFormError(error, values) {
  return {
    ok: false,
    message: 'Please fix the highlighted fields.',
    fieldErrors: z.flattenError(error).fieldErrors,
    values,
  };
}
