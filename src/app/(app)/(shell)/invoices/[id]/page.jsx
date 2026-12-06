import { Suspense } from 'react';
import Link from 'next/link';
import { ArrowLeftIcon } from 'lucide-react';
import { requireOnboardedUser } from '@/server/auth';
import { getInvoiceDetail } from '@/server/queries/invoices';
import { ReminderTimeline } from '@/components/invoices/reminder-timeline';
import { MarkPaidDialog, NudgeHelpedPrompt } from '@/components/invoices/mark-paid-dialog';
import { DemoBadge, InvoiceStatusBadge } from '@/components/invoices/status-badge';
import { InvoiceSkeleton } from '@/components/app/skeletons';
import { dateInTz, formatDate, formatMoney } from '@/lib/dates';

export const metadata = { title: 'Invoice · Nudge' };

/**
 * The back link is static and renders instantly; params, the session and the
 * invoice are all request-time, so they stream in behind Suspense.
 * @param {{ params: Promise<{ id: string }>, searchParams: Promise<{ created?: string }> }} props
 */
export default function InvoicePage(props) {
  return (
    <div className="space-y-6">
      <Link
        href="/dashboard"
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm"
      >
        <ArrowLeftIcon className="size-4" /> Dashboard
      </Link>
      <Suspense fallback={<InvoiceSkeleton />}>
        <InvoiceDetail {...props} />
      </Suspense>
    </div>
  );
}

/** @param {{ params: Promise<{ id: string }>, searchParams: Promise<{ created?: string }> }} props */
async function InvoiceDetail({ params, searchParams }) {
  const [{ id }, { created }, { supabase, profile }] = await Promise.all([
    params,
    searchParams,
    requireOnboardedUser(),
  ]);
  const inv = await getInvoiceDetail(supabase, id, profile.timezone);
  const openReminders = inv.reminders.filter(
    (r) => r.status === 'scheduled' || r.status === 'pending_approval',
  );

  return (
    <div className="space-y-6">
      {/* The "just saved" note only makes sense while the sequence is still live. */}
      {created && openReminders.length > 0 && (
        <p role="status" className="rounded-lg bg-sky-500/10 p-3 text-sm">
          Saved. {openReminders.length} reminder{openReminders.length === 1 ? ' is' : 's are'} scheduled.{' '}
          {profile.approval_mode === 'review'
            ? 'Nothing is sent without your OK.'
            : 'They’ll go out automatically from your Gmail.'}
        </p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              #{inv.invoiceNumber} · {inv.client.name}
            </h1>
            <InvoiceStatusBadge status={inv.status} daysOverdue={inv.daysOverdue} />
            {inv.isDemo && <DemoBadge />}
          </div>
          <p className="text-muted-foreground text-sm">
            <span className="text-foreground font-medium">{formatMoney(inv.amount, inv.currency)}</span> · due{' '}
            {formatDate(inv.dueDate)}
            {inv.issueDate && ` · issued ${formatDate(inv.issueDate)}`} · {inv.client.email}
          </p>
          {inv.paymentInstructions && (
            <p className="text-muted-foreground text-sm">Payment details: {inv.paymentInstructions}</p>
          )}
        </div>
        {inv.status === 'unpaid' || inv.status === 'overdue' ? (
          <MarkPaidDialog
            invoiceId={inv.id}
            invoiceNumber={inv.invoiceNumber}
            openReminders={openReminders.length}
            today={dateInTz(new Date(), profile.timezone)}
          />
        ) : null}
      </div>

      {inv.status === 'paid' && inv.nudgeHelped === null && <NudgeHelpedPrompt invoiceId={inv.id} />}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Reminder sequence</h2>
        <ReminderTimeline
          reminders={inv.reminders}
          timeZone={profile.timezone}
          client={inv.client}
          gmailConnected={profile.gmail_connected}
          isDemo={inv.isDemo}
        />
      </section>
    </div>
  );
}
