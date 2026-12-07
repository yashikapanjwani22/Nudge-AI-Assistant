import { Suspense } from 'react';
import Link from 'next/link';
import { requireOnboardedUser } from '@/server/auth';
import { getDashboard } from '@/server/queries/invoices';
import { createSampleInvoiceAction } from '@/server/actions/invoices';
import { StatCards } from '@/components/dashboard/stat-cards';
import { InvoiceTable } from '@/components/dashboard/invoice-table';
import { DashboardSkeleton } from '@/components/app/skeletons';
import { SubmitButton } from '@/components/forms/field';
import { Skeleton } from '@/components/ui/skeleton';
import { buttonVariants } from '@/components/ui/button';
import { Analytics } from '@/components/app/analytics';

export const metadata = { title: 'Dashboard · Nudge' };

/** Static shell renders instantly; per-user data streams in behind Suspense. */
export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <Suspense fallback={<Skeleton className="h-8 w-40" />}>
          <Greeting />
        </Suspense>
        <p className="text-muted-foreground text-sm">Here&apos;s where your money stands.</p>
      </div>
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function Greeting() {
  const { profile } = await requireOnboardedUser();
  return (
    <h1 className="text-2xl font-semibold tracking-tight">
      Hi {profile.full_name?.split(' ')[0] ?? 'there'}
    </h1>
  );
}

async function DashboardContent() {
  const { supabase, profile } = await requireOnboardedUser();
  const { stats, invoices, pendingApprovalCount } = await getDashboard(supabase, profile.timezone);

  return (
    <div className="space-y-6">
      <Analytics userId={profile.id} isDemo={profile.is_demo} event="dashboard_viewed" />
      {pendingApprovalCount > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <p>
            <strong>{pendingApprovalCount}</strong> reminder{pendingApprovalCount === 1 ? '' : 's'} need
            {pendingApprovalCount === 1 ? 's' : ''} your OK.
          </p>
          <a href="#invoices" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
            Review now
          </a>
        </div>
      )}

      <StatCards stats={stats} baselineDaysLate={profile.baseline_days_late} />

      <section id="invoices" className="space-y-3">
        <h2 className="text-lg font-semibold">Invoices</h2>
        {invoices.length ? (
          <InvoiceTable invoices={invoices} timeZone={profile.timezone} />
        ) : (
          <div className="grid place-items-center gap-4 rounded-xl border border-dashed p-10 text-center">
            <p className="text-muted-foreground max-w-sm text-sm">
              No invoices yet. Add one, or try a sample to see your reminders in 30 seconds.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/invoices/new" className={buttonVariants()}>
                Add an invoice
              </Link>
              <form action={createSampleInvoiceAction}>
                <SubmitButton variant="outline" pendingText="Creating sample…">
                  Try with a sample invoice
                </SubmitButton>
              </form>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
