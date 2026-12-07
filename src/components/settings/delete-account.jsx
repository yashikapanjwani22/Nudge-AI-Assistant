'use client';

import { useActionState, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { reset } from '@/lib/analytics/client';
import { deleteAccountAction } from '@/server/actions/profile';

/** Settings → danger zone. Irreversible, so it asks for the word DELETE. */
export function DeleteAccount() {
  const [state, action] = useActionState(deleteAccountAction, { ok: false });
  const [confirm, setConfirm] = useState('');

  return (
    <section
      className="border-destructive/30 grid gap-3 rounded-lg border p-4"
      aria-labelledby="delete-heading"
    >
      <div className="grid gap-1">
        <h2 id="delete-heading" className="font-semibold">
          Delete my account
        </h2>
        <p className="text-muted-foreground text-sm">
          Removes your invoices, reminders, clients, uploaded PDFs and settings, and revokes Gmail access.
          This can&apos;t be undone.
        </p>
      </div>
      <Dialog>
        <DialogTrigger render={<Button variant="destructive" className="justify-self-start" />}>
          Delete my account
        </DialogTrigger>
        <DialogContent>
          <form action={action} onSubmit={() => reset()} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Delete everything?</DialogTitle>
              <DialogDescription>
                Scheduled reminders stop immediately. Emails already sent stay in your Gmail and your
                clients&apos; inboxes.
              </DialogDescription>
            </DialogHeader>
            <Field id="confirm" label="Type DELETE to confirm" error={state.fieldErrors?.confirm}>
              {(a11y) => (
                <Input
                  {...a11y}
                  name="confirm"
                  autoComplete="off"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                />
              )}
            </Field>
            <FormMessage state={state.fieldErrors ? { ok: false } : state} />
            <DialogFooter>
              <SubmitButton variant="destructive" pendingText="Deleting…" disabled={confirm !== 'DELETE'}>
                Delete my account
              </SubmitButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  );
}
