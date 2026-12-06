import { Suspense } from 'react';
import { requireOnboardedUser } from '@/server/auth';
import { InvoiceForm } from '@/components/invoices/invoice-form';
import { FormSkeleton } from '@/components/app/skeletons';

export const metadata = { title: 'Add invoice · Nudge' };

/** A sensible default currency from the user's timezone (they can change it). */
function currencyForTimeZone(tz) {
  if (tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return 'INR';
  if (tz === 'Europe/London') return 'GBP';
  if (tz.startsWith('Europe/')) return 'EUR';
  if (tz.startsWith('Australia/')) return 'AUD';
  if (tz === 'Asia/Singapore') return 'SGD';
  if (tz === 'Asia/Dubai') return 'AED';
  return 'USD';
}

export default function NewInvoicePage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Add an invoice</h1>
        <p className="text-muted-foreground text-sm">
          Upload an invoice you&apos;ve already sent (or type it in). Nudge drafts the reminders and schedules
          them for you to approve.
        </p>
      </div>
      <Suspense fallback={<FormSkeleton rows={6} />}>
        <NewInvoiceForm />
      </Suspense>
    </div>
  );
}

async function NewInvoiceForm() {
  const { profile } = await requireOnboardedUser();
  return (
    <InvoiceForm
      userId={profile.id}
      defaults={{
        currency: currencyForTimeZone(profile.timezone),
        reminderOffsets: profile.reminder_offsets,
        headsUp: profile.heads_up_enabled,
      }}
    />
  );
}
