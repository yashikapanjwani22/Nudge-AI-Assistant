import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const INVOICE_STYLES = {
  overdue: 'bg-red-500/10 text-red-700 dark:text-red-400',
  unpaid: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  paid: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  cancelled: 'bg-muted text-muted-foreground',
};

/** @param {{ status: 'overdue'|'unpaid'|'paid'|'cancelled', daysOverdue?: number }} props */
export function InvoiceStatusBadge({ status, daysOverdue = 0 }) {
  const label = status === 'overdue' ? `Overdue ${daysOverdue}d` : status[0].toUpperCase() + status.slice(1);
  return <Badge className={cn('font-semibold', INVOICE_STYLES[status])}>{label}</Badge>;
}

const REMINDER_LABELS = {
  scheduled: ['Scheduled', 'bg-sky-500/10 text-sky-700 dark:text-sky-400'],
  pending_approval: ['Needs approval', 'bg-amber-500/10 text-amber-700 dark:text-amber-400'],
  sending: ['Sending', 'bg-sky-500/10 text-sky-700 dark:text-sky-400'],
  sent: ['Sent', 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'],
  skipped: ['Skipped', 'bg-muted text-muted-foreground'],
  cancelled: ['Cancelled', 'bg-muted text-muted-foreground'],
  failed: ['Failed', 'bg-red-500/10 text-red-700 dark:text-red-400'],
};

/** @param {{ status: keyof typeof REMINDER_LABELS }} props */
export function ReminderStatusBadge({ status }) {
  const [label, style] = REMINDER_LABELS[status] ?? [status, ''];
  return <Badge className={style}>{label}</Badge>;
}

/** Visible label on every piece of sample data (research/metrics honesty rule). */
export function DemoBadge({ className }) {
  return (
    <Badge variant="outline" className={cn('border-dashed tracking-wide uppercase', className)}>
      Demo data
    </Badge>
  );
}
