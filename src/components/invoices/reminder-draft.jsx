'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { regenerateReminderAction, updateReminderDraftAction } from '@/server/actions/reminders';
import { TONE_LABELS } from '@/lib/reminders/labels';
import { TONES } from '@/lib/validation';

/**
 * F5/F6 – an editable draft: rewrite it in another tone, or edit the text directly.
 * Only rendered for reminders that haven't gone out yet.
 * @param {{ reminder: { id: string, subject: string, body: string, tone: 'friendly' | 'balanced' | 'firm' } }} props
 */
export function ReminderDraft({ reminder }) {
  const [editing, setEditing] = useState(false);
  const [tone, setTone] = useState(reminder.tone);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(/** @type {string | null} */ (null));

  // A new draft from the server (after regenerate/save) resets the local tone.
  const [syncedTone, setSyncedTone] = useState(reminder.tone);
  if (syncedTone !== reminder.tone) {
    setSyncedTone(reminder.tone);
    setTone(reminder.tone);
  }

  function regenerate() {
    setError(null);
    startTransition(async () => {
      const result = await regenerateReminderAction({ reminderId: reminder.id, tone });
      if (!result.ok) return setError(result.message);
      toast.success(result.message ?? `Rewritten in a ${TONE_LABELS[tone].toLowerCase()} tone.`);
    });
  }

  /** @param {FormData} formData */
  function save(formData) {
    setError(null);
    startTransition(async () => {
      const result = await updateReminderDraftAction({
        reminderId: reminder.id,
        subject: String(formData.get('subject') ?? ''),
        body: String(formData.get('body') ?? ''),
      });
      if (!result.ok) return setError(result.message);
      setEditing(false);
      toast.success('Draft saved.');
    });
  }

  if (editing) {
    return (
      <form action={save} className="grid gap-3 border-t p-3">
        <label className="grid gap-1 text-xs font-medium">
          Subject
          <Input name="subject" defaultValue={reminder.subject} maxLength={200} required />
        </label>
        <label className="grid gap-1 text-xs font-medium">
          Email
          <Textarea name="body" defaultValue={reminder.body} rows={10} maxLength={5000} required />
        </label>
        {error && (
          <p role="alert" className="text-destructive text-xs">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <Button type="submit" size="sm" disabled={pending}>
            {pending ? 'Saving…' : 'Save draft'}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => setEditing(false)}
            disabled={pending}
          >
            Cancel
          </Button>
        </div>
      </form>
    );
  }

  const index = TONES.indexOf(tone);
  return (
    <div className="border-t">
      <pre className="text-foreground/90 px-3 py-3 font-sans text-sm whitespace-pre-wrap" aria-busy={pending}>
        {pending && !editing ? 'Rewriting…' : reminder.body}
      </pre>
      <div className="bg-muted/30 flex flex-wrap items-end gap-x-4 gap-y-3 border-t px-3 py-3">
        <div className="grid min-w-52 flex-1 gap-2">
          <span id={`tone-${reminder.id}`} className="text-xs font-medium">
            Tone: {TONE_LABELS[tone]}
          </span>
          <Slider
            aria-labelledby={`tone-${reminder.id}`}
            min={0}
            max={TONES.length - 1}
            step={1}
            value={[index]}
            onValueChange={(v) => setTone(TONES[Array.isArray(v) ? v[0] : v])}
            disabled={pending}
          />
          <div className="text-muted-foreground flex justify-between text-[11px]">
            {TONES.map((t) => (
              <span key={t}>{TONE_LABELS[t]}</span>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={regenerate} disabled={pending}>
            {pending
              ? 'Rewriting…'
              : tone === reminder.tone
                ? 'Rewrite'
                : `Rewrite as ${TONE_LABELS[tone].toLowerCase()}`}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setEditing(true)} disabled={pending}>
            Edit
          </Button>
        </div>
        {error && (
          <p role="alert" className="text-destructive w-full text-xs">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
