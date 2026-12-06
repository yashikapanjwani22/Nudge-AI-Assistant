'use client';

import { useActionState, useState } from 'react';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Field, FormMessage, NativeSelect, SubmitButton } from '@/components/forms/field';
import { createInvoiceAction } from '@/server/actions/invoices';
import { CURRENCIES, formDataToObject, invoiceSchema } from '@/lib/validation';
import { STEP_LABELS } from '@/lib/reminders/labels';
import { PdfUpload } from './pdf-upload';

/** Below this, a prefilled field is highlighted for the user to double-check. */
const LOW_CONFIDENCE = 0.7;
const OPTIONAL = new Set(['issueDate', 'paymentInstructions']);
const REVIEW_CLASS = 'rounded-md bg-amber-50 p-2 -m-2 dark:bg-amber-950/30';

/** @type {import('@/lib/validation').FormState} */
const INITIAL = { ok: false };

/**
 * F4a/F4b – add an invoice from a PDF (prefills the form) or by hand. Validates with the same zod schema as the server
 * for instant feedback; the server action re-validates (the real check).
 * @param {{ userId: string, defaults: { currency: string, reminderOffsets: number[], headsUp: boolean } }} props
 */
export function InvoiceForm({ userId, defaults }) {
  const [state, formAction] = useActionState(createInvoiceAction, INITIAL);
  const [clientErrors, setClientErrors] = useState(/** @type {Record<string, string[] | undefined>} */ ({}));
  const offsets = [0, 1, 2].map((i) => defaults.reminderOffsets[i] ?? [0, 7, 14][i]);
  const [enabled, setEnabled] = useState(offsets.map((_, i) => i < defaults.reminderOffsets.length));

  const errors = { ...state.fieldErrors, ...clientErrors };
  const [extracted, setExtracted] = useState(/** @type {import('./pdf-upload').Extracted | null} */ (null));
  const v = state.values ?? extracted?.values ?? {};

  /**
   * Hint + highlight for a field the PDF reader filled in with low confidence (or couldn't find).
   * @param {string} field
   * @param {string} [hint] the field's normal hint
   */
  function review(field, hint) {
    if (!extracted || state.values) return { hint };
    const found = Boolean(extracted.values[field]);
    // Optional fields that simply are not on the invoice need no attention.
    if ((!found && OPTIONAL.has(field)) || (extracted.confidence[field] ?? 0) >= LOW_CONFIDENCE)
      return { hint };
    return {
      hint: extracted.values[field]
        ? 'Please double-check this one.'
        : 'Not found in the PDF. Please fill it in.',
      className: REVIEW_CLASS,
    };
  }

  /** @param {React.FormEvent<HTMLFormElement>} event */
  function validate(event) {
    const result = invoiceSchema.safeParse(formDataToObject(new FormData(event.currentTarget)));
    if (result.success) return setClientErrors({});
    event.preventDefault();
    setClientErrors(z.flattenError(result.error).fieldErrors);
  }

  return (
    <form action={formAction} onSubmit={validate} noValidate className="grid gap-5">
      <PdfUpload
        userId={userId}
        onExtracted={(e) => {
          setExtracted(e);
          setClientErrors({});
        }}
      />
      <div className="text-muted-foreground flex items-center gap-3 text-xs">
        <span className="bg-border h-px flex-1" />
        {extracted ? 'check and edit the details' : 'or type it in'}
        <span className="bg-border h-px flex-1" />
      </div>
      {extracted && (
        <>
          <input type="hidden" name="pdfPath" value={extracted.pdfPath} />
          <input type="hidden" name="extractionConfidence" value={JSON.stringify(extracted.confidence)} />
        </>
      )}

      <FormMessage
        state={
          Object.keys(clientErrors).length
            ? { ok: false, message: 'Please fix the highlighted fields.' }
            : state
        }
      />

      <div key={extracted?.pdfPath ?? 'manual'} className="grid gap-5">
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="sr-only">Client</legend>
          <Field id="clientName" label="Client name" error={errors.clientName} {...review('clientName')}>
            {(a) => (
              <Input
                {...a}
                name="clientName"
                defaultValue={v.clientName}
                autoComplete="organization"
                placeholder="Acme Studio"
                required
              />
            )}
          </Field>
          <Field
            id="clientEmail"
            label="Client email"
            error={errors.clientEmail}
            {...review('clientEmail', 'Where reminders will go.')}
          >
            {(a) => (
              <Input
                {...a}
                name="clientEmail"
                defaultValue={v.clientEmail}
                type="email"
                placeholder="accounts@acme.com"
                required
              />
            )}
          </Field>
        </fieldset>

        <fieldset className="grid gap-4 sm:grid-cols-[1fr_1fr_8rem]">
          <legend className="sr-only">Invoice</legend>
          <Field
            id="invoiceNumber"
            label="Invoice #"
            error={errors.invoiceNumber}
            {...review('invoiceNumber')}
          >
            {(a) => (
              <Input {...a} name="invoiceNumber" defaultValue={v.invoiceNumber} placeholder="1042" required />
            )}
          </Field>
          <Field id="amount" label="Amount" error={errors.amount} {...review('amount')}>
            {(a) => (
              <Input
                {...a}
                name="amount"
                defaultValue={v.amount}
                type="number"
                inputMode="decimal"
                min="0.01"
                step="0.01"
                placeholder="1800"
                required
              />
            )}
          </Field>
          <Field id="currency" label="Currency" error={errors.currency} {...review('currency')}>
            {(a) => (
              <NativeSelect {...a} name="currency" defaultValue={v.currency ?? defaults.currency}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            )}
          </Field>
          <Field
            id="issueDate"
            label="Issue date (optional)"
            error={errors.issueDate}
            {...review('issueDate')}
          >
            {(a) => <Input {...a} name="issueDate" defaultValue={v.issueDate} type="date" />}
          </Field>
          <Field id="dueDate" label="Due date" error={errors.dueDate} {...review('dueDate')}>
            {(a) => <Input {...a} name="dueDate" defaultValue={v.dueDate} type="date" required />}
          </Field>
        </fieldset>

        <Field
          id="paymentInstructions"
          label="How to pay you (optional)"
          error={errors.paymentInstructions}
          {...review(
            'paymentInstructions',
            'Included in every reminder, e.g. bank details or a payment link.',
          )}
        >
          {(a) => (
            <Textarea
              {...a}
              name="paymentInstructions"
              defaultValue={v.paymentInstructions}
              rows={2}
              maxLength={1000}
            />
          )}
        </Field>
      </div>

      <fieldset className="grid gap-3 rounded-lg border p-4">
        <legend className="px-1 text-sm font-medium">Reminders</legend>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="headsUp"
            defaultChecked={defaults.headsUp}
            className="accent-primary"
          />
          {STEP_LABELS[0]} 3 days before the due date
        </label>
        {offsets.map((offset, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
            <label className="flex min-w-40 items-center gap-2">
              <input
                type="checkbox"
                checked={enabled[i]}
                onChange={(e) => setEnabled((prev) => prev.map((v, j) => (j === i ? e.target.checked : v)))}
                className="accent-primary"
              />
              {STEP_LABELS[i + 1]}
            </label>
            <Input
              name="reminderOffsets[]"
              type="number"
              min={-30}
              max={90}
              defaultValue={offset}
              disabled={!enabled[i]}
              aria-label={`${STEP_LABELS[i + 1]}: days after the due date`}
              className="w-20"
            />
            <span className="text-muted-foreground">days after due</span>
          </div>
        ))}
        {errors.reminderOffsets && <p className="text-destructive text-xs">{errors.reminderOffsets[0]}</p>}
        <p className="text-muted-foreground text-xs">
          Already overdue? The sequence starts at the next 9:00 your time and keeps the same gaps.
        </p>
      </fieldset>

      <div>
        <SubmitButton size="lg" pendingText="Saving & drafting…">
          Save &amp; draft reminders
        </SubmitButton>
      </div>
    </form>
  );
}
