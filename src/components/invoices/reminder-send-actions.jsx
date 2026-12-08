'use client';

import { useTransition } from 'react';
import { toast } from 'sonner';
import { Check, Copy, Mail, Send, SkipForward } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { approveAndSendAction, markSentManuallyAction, skipReminderAction } from '@/server/actions/reminders';

/**
 * F3/F6 – what the user can do with a reminder that hasn't gone out:
 * approve & send (Gmail), or send it themselves (Copy · Open in mail app · I sent it), or skip.
 * @param {{
 *   reminder: { id: string, status: string, subject: string, body: string },
 *   client: { name: string, email: string },
 *   gmailConnected: boolean,
 *   isDemo: boolean,
 *   sendNow?: boolean,
 * }} props `sendNow`: the invoice is already overdue, so this reminder can go before its slot
 */
export function ReminderSendActions({ reminder, client, gmailConnected, isDemo, sendNow = false }) {
  const [pending, startTransition] = useTransition();
  const due = reminder.status === 'pending_approval' || sendNow;
  const mailto = `mailto:${encodeURIComponent(client.email)}?subject=${encodeURIComponent(reminder.subject)}&body=${encodeURIComponent(reminder.body.replace(/\r?\n/g, '\r\n'))}`;

  /** @param {() => Promise<{ ok: boolean, message?: string }>} action @param {string} success */
  const run = (action, success) =>
    startTransition(async () => {
      const result = await action();
      if (result.ok) toast.success(success);
      else toast.error(result.message ?? 'Please try again.');
    });

  async function copy() {
    try {
      await navigator.clipboard.writeText(reminder.body);
      toast.success('Email copied. Paste it into your mail app.');
    } catch {
      toast.error('Couldn’t copy. Select the text and copy it instead.');
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-t px-3 py-3">
      {due && gmailConnected && !isDemo && (
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => approveAndSendAction(reminder.id), `Sent to ${client.email}.`)}
        >
          <Send aria-hidden /> {pending ? 'Sending…' : 'Approve & send'}
        </Button>
      )}
      <Button size="sm" variant="outline" onClick={copy} disabled={pending}>
        <Copy aria-hidden /> Copy
      </Button>
      <a href={mailto} className={buttonVariants({ size: 'sm', variant: 'outline' })}>
        <Mail aria-hidden /> Open in mail app
      </a>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => run(() => markSentManuallyAction(reminder.id), 'Marked as sent.')}
      >
        <Check aria-hidden /> I sent it
      </Button>
      <Button
        size="sm"
        variant="ghost"
        disabled={pending}
        onClick={() => run(() => skipReminderAction(reminder.id), 'Reminder skipped.')}
      >
        <SkipForward aria-hidden /> Skip
      </Button>
      {due && !gmailConnected && !isDemo && (
        <p className="text-muted-foreground w-full text-xs">
          Connect Gmail in Settings to send with one click, or send it from your own mail app and tap “I sent
          it”.
        </p>
      )}
      {isDemo && (
        <p className="text-muted-foreground w-full text-xs">DEMO DATA: sample reminders are never emailed.</p>
      )}
    </div>
  );
}
