'use client';

import { useActionState, useState } from 'react';
import { toast } from 'sonner';
import { MessageSquareIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FormMessage, SubmitButton } from '@/components/forms/field';
import { submitFeedbackAction } from '@/server/actions/feedback';
import { cn } from '@/lib/utils';

const LABELS = ['Very poor', 'Poor', 'Okay', 'Good', 'Great'];

/** F9 – header button: 1–5 rating plus optional text, sent with the current page. */
export function FeedbackButton() {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [state, action] = useActionState(
    /** @type {typeof submitFeedbackAction} */ async (prev, formData) => {
      // Read at submit time: the header is prerendered, so no usePathname() here.
      formData.set('page', window.location.pathname);
      const result = await submitFeedbackAction(prev, formData);
      if (result.ok) {
        toast.success(result.message);
        setOpen(false);
        setRating(0);
      }
      return result;
    },
    { ok: false },
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="ghost" size="sm" />}>
        <MessageSquareIcon className="sm:hidden" aria-hidden />
        <span className="sr-only sm:not-sr-only">Feedback</span>
      </DialogTrigger>
      <DialogContent>
        <form action={action} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>How is Nudge working for you?</DialogTitle>
            <DialogDescription>Goes straight to the person building it.</DialogDescription>
          </DialogHeader>
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">Rating</legend>
            <div className="flex gap-2">
              {LABELS.map((label, i) => (
                <label
                  key={label}
                  className={cn(
                    'hover:bg-muted grid size-10 cursor-pointer place-items-center rounded-lg border text-sm font-medium has-focus-visible:ring-3',
                    rating === i + 1 && 'bg-primary text-primary-foreground hover:bg-primary',
                  )}
                  title={label}
                >
                  <input
                    type="radio"
                    name="rating"
                    value={i + 1}
                    checked={rating === i + 1}
                    onChange={() => setRating(i + 1)}
                    className="sr-only"
                    aria-label={`${i + 1} – ${label}`}
                  />
                  {i + 1}
                </label>
              ))}
            </div>
            {state.fieldErrors?.rating && (
              <p className="text-destructive text-xs">{state.fieldErrors.rating[0]}</p>
            )}
          </fieldset>
          <Field id="feedback-text" label="Anything to add? (optional)" error={state.fieldErrors?.text}>
            {(a11y) => (
              <Textarea
                {...a11y}
                name="text"
                rows={4}
                maxLength={2000}
                placeholder="What was confusing, missing or great?"
                defaultValue={state.values?.text}
              />
            )}
          </Field>
          {!state.ok && !state.fieldErrors && <FormMessage state={state} />}
          <DialogFooter>
            <SubmitButton pendingText="Sending…" disabled={!rating}>
              Send feedback
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
