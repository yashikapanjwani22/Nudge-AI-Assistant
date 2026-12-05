'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Field, FormMessage, NativeSelect, RadioCard, SubmitButton } from '@/components/forms/field';
import { completeOnboardingAction } from '@/server/actions/profile';
import { INVOICE_TOOLS, ONBOARDING_STEPS, formDataToObject, onboardingSchema } from '@/lib/validation';
import { cn } from '@/lib/utils';

const TITLES = ["Let's set you up", 'How should your reminders sound?', 'Where are you starting from?'];

/** @type {import('@/lib/validation').FormState} */
const INITIAL = { ok: false };

/**
 * F2 – three short screens in one <form>. Hidden screens stay mounted so every value
 * submits together; "Next" validates only the current screen's fields.
 * @param {{ defaults: { fullName: string, businessName: string, timeZone: string }, timeZones: string[] }} props
 */
export function OnboardingWizard({ defaults, timeZones }) {
  const [state, formAction] = useActionState(completeOnboardingAction, INITIAL);
  const [step, setStep] = useState(0);
  const [clientErrors, setClientErrors] = useState(/** @type {Record<string, string[] | undefined>} */ ({}));
  const formRef = useRef(/** @type {HTMLFormElement | null} */ (null));
  const tzRef = useRef(/** @type {HTMLSelectElement | null} */ (null));
  const errors = { ...state.fieldErrors, ...clientErrors };
  const v = state.values ?? {};

  // Pre-select the browser's timezone (only if the profile still has the default).
  useEffect(() => {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tzRef.current && defaults.timeZone === 'UTC' && timeZones.includes(detected))
      tzRef.current.value = detected;
  }, [defaults.timeZone, timeZones]);

  // A server-side error on an earlier screen: jump back to it. (Adjusting state while
  // rendering when the action result changes, instead of an effect.)
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    const first = ONBOARDING_STEPS.findIndex((keys) => keys.some((k) => state.fieldErrors?.[k]));
    if (first >= 0) setStep(first);
  }

  /** Validates the given screen's fields; returns true when they're fine. */
  function validateStep(index) {
    const keys = ONBOARDING_STEPS[index];
    const data = formDataToObject(new FormData(/** @type {HTMLFormElement} */ (formRef.current)));
    const result = onboardingSchema.pick(Object.fromEntries(keys.map((k) => [k, true]))).safeParse(data);
    setClientErrors(result.success ? {} : z.flattenError(result.error).fieldErrors);
    return result.success;
  }

  return (
    <form
      ref={formRef}
      action={formAction}
      onSubmit={(e) => {
        if (!validateStep(step)) e.preventDefault();
      }}
      noValidate
      className="grid gap-6"
    >
      <div className="space-y-2">
        <div className="flex items-center gap-1.5" aria-hidden>
          {TITLES.map((_, i) => (
            <span key={i} className={cn('h-1.5 w-8 rounded-full', i <= step ? 'bg-primary' : 'bg-muted')} />
          ))}
        </div>
        <p className="text-muted-foreground text-xs">Step {step + 1} of 3</p>
        <h1 className="text-2xl font-semibold tracking-tight">{TITLES[step]}</h1>
      </div>

      <FormMessage state={state.ok ? null : state} />

      <div className={cn('grid gap-4', step !== 0 && 'hidden')}>
        <Field id="fullName" label="Your name" error={errors.fullName} hint="Used to sign your reminders.">
          {(a) => (
            <Input
              {...a}
              name="fullName"
              autoComplete="name"
              defaultValue={v.fullName ?? defaults.fullName}
            />
          )}
        </Field>
        <Field id="businessName" label="Business name (optional)" error={errors.businessName}>
          {(a) => (
            <Input
              {...a}
              name="businessName"
              autoComplete="organization"
              defaultValue={v.businessName ?? defaults.businessName}
            />
          )}
        </Field>
        <Field
          id="timeZone"
          label="Timezone"
          error={errors.timeZone}
          hint="Reminders go out at 9:00 your time."
        >
          {(a) => (
            <NativeSelect {...a} ref={tzRef} name="timeZone" defaultValue={v.timeZone ?? defaults.timeZone}>
              {timeZones.map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>

      <div className={cn('grid gap-5', step !== 1 && 'hidden')}>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Default tone</legend>
          <RadioCard
            name="defaultTone"
            value="friendly"
            title="Friendly"
            description="Warm and easy-going. Assumes it slipped through."
            defaultChecked={v.defaultTone === 'friendly'}
          />
          <RadioCard
            name="defaultTone"
            value="balanced"
            title="Balanced"
            description="Polite and clear about the date."
            defaultChecked={(v.defaultTone ?? 'balanced') === 'balanced'}
          />
          <RadioCard
            name="defaultTone"
            value="firm"
            title="Firm"
            description="Direct and businesslike. Still courteous."
            defaultChecked={v.defaultTone === 'firm'}
          />
          {errors.defaultTone && <p className="text-destructive text-xs">{errors.defaultTone[0]}</p>}
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Before a reminder goes out</legend>
          <RadioCard
            name="approvalMode"
            value="review"
            title="Review before sending (recommended)"
            description="Nothing reaches a client until you say so."
            defaultChecked
          />
          <RadioCard
            name="approvalMode"
            value="auto"
            title="Auto-send"
            description="Needs Gmail connected. You can switch later in Settings."
            disabled
          />
          {errors.approvalMode && <p className="text-destructive text-xs">{errors.approvalMode[0]}</p>}
        </fieldset>
      </div>

      <div className={cn('grid gap-4', step !== 2 && 'hidden')}>
        <p className="text-muted-foreground text-sm">We use this to show you how much faster you get paid.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id="baselineInvoicesPerMonth"
            label="Invoices you send per month"
            error={errors.baselineInvoicesPerMonth}
          >
            {(a) => (
              <Input
                {...a}
                name="baselineInvoicesPerMonth"
                type="number"
                min={0}
                max={1000}
                defaultValue={v.baselineInvoicesPerMonth ?? 5}
              />
            )}
          </Field>
          <Field
            id="baselineDaysLate"
            label="How many days late you usually get paid"
            error={errors.baselineDaysLate}
          >
            {(a) => (
              <Input
                {...a}
                name="baselineDaysLate"
                type="number"
                min={0}
                max={365}
                defaultValue={v.baselineDaysLate ?? 14}
              />
            )}
          </Field>
        </div>
        <Field id="currentInvoiceTool" label="How you make invoices today" error={errors.currentInvoiceTool}>
          {(a) => (
            <NativeSelect
              {...a}
              name="currentInvoiceTool"
              defaultValue={v.currentInvoiceTool ?? INVOICE_TOOLS[0]}
            >
              {INVOICE_TOOLS.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </div>

      <div className="flex gap-2">
        {step > 0 && (
          <Button type="button" variant="outline" onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
        )}
        {step < 2 ? (
          <Button type="button" onClick={() => validateStep(step) && setStep((s) => s + 1)}>
            Next
          </Button>
        ) : (
          <SubmitButton pendingText="Finishing…">Finish</SubmitButton>
        )}
      </div>
    </form>
  );
}
