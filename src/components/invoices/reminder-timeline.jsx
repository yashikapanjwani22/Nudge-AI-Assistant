import { ReminderStatusBadge } from '@/components/invoices/status-badge';
import { STEP_LABELS, TONE_LABELS } from '@/lib/reminders/labels';
import { cn } from '@/lib/utils';

/**
 * Reminder sequence for one invoice. Drafts are read-only here in Stage 4;
 * editing, tone regeneration and approve/send arrive with the AI and sending stages.
 * @param {{ reminders: Array<{ id: string, step: number, status: string, channel: string | null, scheduled_for: string, sent_at: string | null, subject: string, body: string, tone: string, ai_generated: boolean, error: string | null }>, timeZone: string }} props
 */
export function ReminderTimeline({ reminders, timeZone }) {
  const when = (iso) =>
    new Intl.DateTimeFormat('en', {
      timeZone,
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));

  if (!reminders.length) {
    return <p className="text-muted-foreground text-sm">No reminders for this invoice.</p>;
  }

  return (
    <ol className="relative space-y-4 border-l pl-6">
      {reminders.map((r) => {
        const open = r.status === 'scheduled' || r.status === 'pending_approval';
        return (
          <li key={r.id} className="relative">
            <span
              aria-hidden
              className={cn(
                'bg-background absolute top-1.5 -left-[31px] size-3 rounded-full border-2',
                r.status === 'sent'
                  ? 'border-emerald-500 bg-emerald-500'
                  : open
                    ? 'border-primary'
                    : 'border-muted-foreground/40',
              )}
            />
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">
                Step {r.step} · {STEP_LABELS[r.step]}
              </span>
              <ReminderStatusBadge status={r.status} />
              <span className="text-muted-foreground">
                {r.sent_at ? `Sent ${when(r.sent_at)}` : when(r.scheduled_for)}
                {r.channel && ` · ${r.channel === 'gmail' ? 'Gmail' : 'sent manually'}`}
              </span>
            </div>
            <details className="group mt-2 rounded-lg border" open={r.status === 'pending_approval'}>
              <summary className="hover:bg-muted/40 cursor-pointer list-none rounded-lg px-3 py-2 text-sm">
                <span className="font-medium">{r.subject}</span>
                <span className="text-muted-foreground ml-2 text-xs">
                  {TONE_LABELS[r.tone]} · {r.ai_generated ? 'AI draft' : 'Template'} ·{' '}
                  <span className="group-open:hidden">show email</span>
                  <span className="hidden group-open:inline">hide</span>
                </span>
              </summary>
              <pre className="text-foreground/90 border-t px-3 py-3 font-sans text-sm whitespace-pre-wrap">
                {r.body}
              </pre>
            </details>
            {r.error && <p className="text-destructive mt-1 text-xs">{r.error}</p>}
          </li>
        );
      })}
    </ol>
  );
}
