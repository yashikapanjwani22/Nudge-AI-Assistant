import Link from 'next/link';
import { DemoBadge, InvoiceStatusBadge } from '@/components/invoices/status-badge';
import { formatDate, formatMoney } from '@/lib/dates';
import { STEP_LABELS } from '@/lib/reminders/labels';

/**
 * @param {{ invoices: import('@/server/queries/invoices').InvoiceRow[], timeZone: string }} props
 */
export function InvoiceTable({ invoices, timeZone }) {
  const when = (iso) =>
    new Intl.DateTimeFormat('en', { timeZone, month: 'short', day: 'numeric' }).format(new Date(iso));

  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-muted-foreground text-left text-xs">
          <tr>
            <th className="px-3 py-2 font-medium">Client</th>
            <th className="px-3 py-2 font-medium">Invoice</th>
            <th className="px-3 py-2 text-right font-medium">Amount</th>
            <th className="px-3 py-2 font-medium">Due</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Next nudge</th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((inv) => (
            <tr key={inv.id} className="hover:bg-muted/40 border-t">
              <td className="px-3 py-2.5">
                <Link href={`/invoices/${inv.id}`} className="font-medium hover:underline">
                  {inv.clientName}
                </Link>
                {inv.isDemo && <DemoBadge className="ml-2" />}
              </td>
              <td className="text-muted-foreground px-3 py-2.5">#{inv.invoiceNumber}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{formatMoney(inv.amount, inv.currency)}</td>
              <td className="px-3 py-2.5">{formatDate(inv.dueDate)}</td>
              <td className="px-3 py-2.5">
                <InvoiceStatusBadge status={inv.status} daysOverdue={inv.daysOverdue} />
              </td>
              <td className="text-muted-foreground px-3 py-2.5">
                {inv.nextReminder ? (
                  <>
                    {when(inv.nextReminder.scheduledFor)}{' '}
                    <span className="text-xs">({STEP_LABELS[inv.nextReminder.step]})</span>
                  </>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
