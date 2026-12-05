import 'server-only';
import { addDays, dateInTz } from '@/lib/dates';
import { createInvoiceWithReminders } from './invoices';

/**
 * DEMO DATA. A realistic, already-overdue sample invoice, so the reminder sequence
 * is visible immediately. The client address is on example.com (reserved by RFC 2606,
 * undeliverable) and invoices with source='demo' are never sent by the sender.
 *
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {import('@/server/auth').Profile} profile
 */
export function createSampleInvoice(supabase, profile) {
  const today = dateInTz(new Date(), profile.timezone);
  return createInvoiceWithReminders(
    supabase,
    profile,
    {
      clientName: 'Acme Studio (sample)',
      clientEmail: 'accounts@example.com',
      invoiceNumber: `DEMO-${today.replaceAll('-', '').slice(2)}`,
      amount: 1800,
      currency: 'USD',
      issueDate: addDays(today, -24),
      dueDate: addDays(today, -10),
      paymentInstructions: 'Bank transfer to Rao Design, account 12345678 (sample)',
      reminderOffsets: profile.reminder_offsets,
      headsUp: false,
    },
    { source: 'demo' },
  );
}
