'use client';

import { useActionState, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Field, FormMessage, NativeSelect, RadioCard, SubmitButton } from '@/components/forms/field';
import { updateSettingsAction } from '@/server/actions/profile';
import { formDataToObject, settingsSchema } from '@/lib/validation';
import { STEP_LABELS } from '@/lib/reminders/labels';

/** @type {import('@/lib/validation').FormState} */
const INITIAL = { ok: false };

/**
 * @param {{ profile: import('@/server/auth').Profile, timeZones: string[] }} props
 */
export function SettingsForm({ profile, timeZones }) {
  const [state, formAction] = useActionState(updateSettingsAction, INITIAL);
  const [clientErrors, setClientErrors] = useState(/** @type {Record<string, string[] | undefined>} */ ({}));
  const errors = { ...state.fieldErrors, ...clientErrors };
  const v = state.values ?? {};
  const offsets = v.reminderOffsets ?? profile.reminder_offsets;
  const checked = (key, fallback) => (state.values ? v[key] === 'on' : fallback);

  useEffect(() => {
    if (state.ok && state.message) toast.success(state.message);
  }, [state]);

  /** @param {React.FormEvent<HTMLFormElement>} event */
  function validate(event) {
    const result = settingsSchema.safeParse(formDataToObject(new FormData(event.currentTarget)));
    if (result.success) return setClientErrors({});
    event.preventDefault();
    setClientErrors(z.flattenError(result.error).fieldErrors);
  }

  return (
    <form action={formAction} onSubmit={validate} noValidate className="grid gap-8">
      <FormMessage state={state.ok ? null : state} />

      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Profile</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="fullName" label="Your name" error={errors.fullName}>
            {(a) => <Input {...a} name="fullName" defaultValue={v.fullName ?? profile.full_name ?? ''} />}
          </Field>
          <Field id="businessName" label="Business name (optional)" error={errors.businessName}>
            {(a) => (
              <Input
                {...a}
                name="businessName"
                defaultValue={v.businessName ?? profile.business_name ?? ''}
              />
            )}
          </Field>
        </div>
        <Field
          id="timeZone"
          label="Timezone"
          error={errors.timeZone}
          hint="Reminders go out at 9:00 your time."
        >
          {(a) => (
            <NativeSelect {...a} name="timeZone" defaultValue={v.timeZone ?? profile.timezone}>
              {timeZones.map((tz) => (
                <option key={tz}>{tz}</option>
              ))}
            </NativeSelect>
          )}
        </Field>
      </section>

      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Reminder defaults</h2>
        <Field id="defaultTone" label="Default tone" error={errors.defaultTone}>
          {(a) => (
            <NativeSelect {...a} name="defaultTone" defaultValue={v.defaultTone ?? profile.default_tone}>
              <option value="friendly">Friendly</option>
              <option value="balanced">Balanced</option>
              <option value="firm">Firm</option>
            </NativeSelect>
          )}
        </Field>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Before a reminder goes out</legend>
          <RadioCard
            name="approvalMode"
            value="review"
            title="Review before sending (recommended)"
            description="Nothing reaches a client until you say so."
            defaultChecked={(v.approvalMode ?? profile.approval_mode) === 'review'}
          />
          <RadioCard
            name="approvalMode"
            value="auto"
            title="Auto-send"
            description={
              profile.gmail_connected
                ? 'Sends from your Gmail at 9:00 your time.'
                : 'Connect Gmail first (coming soon).'
            }
            defaultChecked={(v.approvalMode ?? profile.approval_mode) === 'auto'}
            disabled={!profile.gmail_connected}
          />
          {errors.approvalMode && <p className="text-destructive text-xs">{errors.approvalMode[0]}</p>}
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">
            Sequence for new invoices (days after the due date)
          </legend>
          <div className="flex flex-wrap gap-4">
            {[0, 1, 2].map((i) => (
              <label key={i} className="grid gap-1 text-sm">
                <span className="text-muted-foreground text-xs">{STEP_LABELS[i + 1]}</span>
                <Input
                  name="reminderOffsets[]"
                  type="number"
                  min={-30}
                  max={90}
                  defaultValue={offsets[i] ?? ''}
                  placeholder="off"
                  className="w-24"
                />
              </label>
            ))}
          </div>
          <p className="text-muted-foreground text-xs">Leave a box empty to turn that step off.</p>
          {errors.reminderOffsets && <p className="text-destructive text-xs">{errors.reminderOffsets[0]}</p>}
          <label className="mt-1 flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="headsUpEnabled"
              defaultChecked={checked('headsUpEnabled', profile.heads_up_enabled)}
              className="accent-primary"
            />
            Send a heads-up 3 days before the due date
          </label>
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">Final notice may mention…</legend>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="allowPauseMention"
              defaultChecked={checked('allowPauseMention', profile.allow_pause_mention)}
              className="accent-primary"
            />
            Pausing work until the invoice is paid
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              name="allowLateFeeMention"
              defaultChecked={checked('allowLateFeeMention', profile.allow_late_fee_mention)}
              className="accent-primary"
            />
            A late fee (only if your contract has one)
          </label>
          <p className="text-muted-foreground text-xs">Off by default. Nudge never threatens legal action.</p>
        </fieldset>
      </section>

      <div>
        <SubmitButton>Save settings</SubmitButton>
      </div>
    </form>
  );
}
