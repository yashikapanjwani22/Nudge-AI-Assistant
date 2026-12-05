'use client';

import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { answerNudgeHelpedAction, markInvoicePaidAction } from '@/server/actions/invoices';

/**
 * F7 – mark as paid, then ask "Did Nudge help you get paid?".
 * @param {{ invoiceId: string, invoiceNumber: string, openReminders: number, today: string }} props
 */
export function MarkPaidDialog({ invoiceId, invoiceNumber, openReminders, today }) {
  const [open, setOpen] = useState(false);
  const [paidOn, setPaidOn] = useState(today);
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function confirm() {
    setError('');
    startTransition(async () => {
      const result = await markInvoicePaidAction({ invoiceId, paidOn });
      if (!result.ok) return setError(result.message);
      setOpen(false);
      toast.success(
        result.cancelled
          ? `Paid! ${result.cancelled} pending reminder${result.cancelled === 1 ? '' : 's'} cancelled.`
          : 'Paid!',
      );
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>Mark as paid</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark #{invoiceNumber} as paid?</DialogTitle>
          <DialogDescription>
            {openReminders
              ? `${openReminders} pending reminder${openReminders === 1 ? '' : 's'} will be cancelled. Nothing more is sent.`
              : 'No reminders are pending for this invoice.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="paidOn">Paid on</Label>
          <Input
            id="paidOn"
            type="date"
            value={paidOn}
            max={today}
            onChange={(e) => setPaidOn(e.target.value)}
          />
          {error && <p className="text-destructive text-xs">{error}</p>}
        </div>
        <DialogFooter>
          <Button onClick={confirm} disabled={pending || !paidOn}>
            {pending ? 'Saving…' : 'Confirm'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Shown on a paid invoice until answered. Feeds the "Did Nudge help?" outcome metric. */
export function NudgeHelpedPrompt({ invoiceId }) {
  const [pending, startTransition] = useTransition();
  const answer = (helped) =>
    startTransition(async () => {
      await answerNudgeHelpedAction({ invoiceId, helped });
      toast.success('Thanks for telling us!');
    });

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
      <p className="font-medium">🎉 Paid! Did Nudge help you get paid?</p>
      <div className="flex gap-2">
        <Button size="sm" variant="outline" disabled={pending} onClick={() => answer(true)}>
          Yes
        </Button>
        <Button size="sm" variant="outline" disabled={pending} onClick={() => answer(false)}>
          No
        </Button>
      </div>
    </div>
  );
}
