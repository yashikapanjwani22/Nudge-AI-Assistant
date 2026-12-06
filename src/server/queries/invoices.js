import 'server-only';
import { notFound } from 'next/navigation';
import { dateInTz, diffDays } from '@/lib/dates';

/** Reminder states that still lead to a send. */
export const OPEN_REMINDER_STATUSES = ['scheduled', 'pending_approval'];

/**
 * @typedef {'overdue' | 'unpaid' | 'paid' | 'cancelled'} DisplayStatus
 * @typedef {object} InvoiceRow
 * @property {string} id
 * @property {string} invoiceNumber
 * @property {string} clientName
 * @property {number} amount
 * @property {string} currency
 * @property {string} dueDate
 * @property {DisplayStatus} status
 * @property {number} daysOverdue
 * @property {boolean} isDemo
 * @property {{ step: number, scheduledFor: string, status: string } | null} nextReminder
 */

/**
 * @param {{ status: string, due_date: string }} invoice
 * @param {string} today
 */
function displayStatus(invoice, today) {
  if (invoice.status !== 'unpaid') return { status: invoice.status, daysOverdue: 0 };
  const daysOverdue = Math.max(0, diffDays(invoice.due_date, today));
  return { status: daysOverdue > 0 ? 'overdue' : 'unpaid', daysOverdue };
}

/**
 * Everything the dashboard needs, fetched in parallel. RLS scopes all of it to the user.
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} timeZone
 */
export async function getDashboard(supabase, timeZone) {
  const today = dateInTz(new Date(), timeZone);

  const [stats, invoices, pending] = await Promise.all([
    supabase.rpc('dashboard_stats'),
    supabase
      .from('invoices')
      .select(
        'id, invoice_number, amount, currency, due_date, status, source, clients(name), reminders(step, status, scheduled_for)',
      )
      .order('status', { ascending: true }) // enum order: unpaid, paid, cancelled
      .order('due_date', { ascending: true })
      .limit(200),
    supabase.from('reminders').select('id', { count: 'exact', head: true }).eq('status', 'pending_approval'),
  ]);
  for (const r of [stats, invoices, pending]) if (r.error) throw new Error(r.error.message);

  /** @type {InvoiceRow[]} */
  const rows = invoices.data.map((inv) => {
    const next = inv.reminders
      .filter((r) => OPEN_REMINDER_STATUSES.includes(r.status))
      .sort((a, b) => a.scheduled_for.localeCompare(b.scheduled_for))[0];
    return {
      id: inv.id,
      invoiceNumber: inv.invoice_number,
      clientName: inv.clients?.name ?? '—',
      amount: Number(inv.amount),
      currency: inv.currency,
      dueDate: inv.due_date,
      isDemo: inv.source === 'demo',
      ...displayStatus(inv, today),
      nextReminder: next ? { step: next.step, scheduledFor: next.scheduled_for, status: next.status } : null,
    };
  });

  return {
    stats: (stats.data ?? []).map((s) => ({
      currency: s.currency,
      outstanding: Number(s.outstanding),
      overdue: Number(s.overdue),
      recovered: Number(s.recovered),
      unpaidCount: s.unpaid_count,
      overdueCount: s.overdue_count,
      paidCount: s.paid_count,
      avgDaysLate: s.avg_days_late === null ? null : Number(s.avg_days_late),
    })),
    invoices: rows,
    pendingApprovalCount: pending.count ?? 0,
  };
}

/**
 * One invoice with its client and reminder timeline. 404s when it doesn't exist
 * or belongs to someone else (RLS returns no row either way).
 * @param {import('@supabase/supabase-js').SupabaseClient} supabase
 * @param {string} id
 * @param {string} timeZone
 */
export async function getInvoiceDetail(supabase, id, timeZone) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: inv, error } = await supabase
    .from('invoices')
    .select(
      'id, invoice_number, amount, currency, issue_date, due_date, payment_instructions, status, paid_at, nudge_helped, source, clients(name, email), reminders(id, step, status, channel, scheduled_for, sent_at, subject, body, tone, ai_generated, edited, error)',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!inv) notFound();

  const today = dateInTz(new Date(), timeZone);
  return {
    id: inv.id,
    invoiceNumber: inv.invoice_number,
    amount: Number(inv.amount),
    currency: inv.currency,
    issueDate: inv.issue_date,
    dueDate: inv.due_date,
    paymentInstructions: inv.payment_instructions,
    paidAt: inv.paid_at,
    nudgeHelped: inv.nudge_helped,
    isDemo: inv.source === 'demo',
    client: { name: inv.clients?.name ?? '—', email: inv.clients?.email ?? '' },
    ...displayStatus(inv, today),
    reminders: [...inv.reminders].sort((a, b) => a.step - b.step),
  };
}
