import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatMoney } from '@/lib/dates';

/**
 * F8 – where the money stands. One row of cards per currency (amounts in
 * different currencies are never summed together).
 * @param {{ stats: Awaited<ReturnType<typeof import('@/server/queries/invoices').getDashboard>>['stats'], baselineDaysLate: number | null }} props
 */
export function StatCards({ stats, baselineDaysLate }) {
  const rows = stats.length
    ? stats
    : [
        {
          currency: 'USD',
          outstanding: 0,
          overdue: 0,
          recovered: 0,
          unpaidCount: 0,
          overdueCount: 0,
          paidCount: 0,
          avgDaysLate: null,
        },
      ];

  return (
    <div className="space-y-3">
      {rows.map((s) => (
        <section key={s.currency} aria-label={`${s.currency} invoices`} className="space-y-2">
          {rows.length > 1 && (
            <h2 className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
              {s.currency}
            </h2>
          )}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              label="Outstanding"
              value={formatMoney(s.outstanding, s.currency)}
              note={`${s.unpaidCount} unpaid`}
            />
            <Stat
              label="Overdue"
              value={formatMoney(s.overdue, s.currency)}
              note={`${s.overdueCount} invoice${s.overdueCount === 1 ? '' : 's'}`}
              tone={s.overdue > 0 ? 'warn' : undefined}
            />
            <Stat
              label="Recovered with Nudge"
              value={formatMoney(s.recovered, s.currency)}
              note="Paid after ≥1 reminder"
            />
            <Stat
              label="Avg. days paid late"
              value={s.avgDaysLate === null ? '—' : `${s.avgDaysLate} days`}
              note={baselineDaysLate === null ? 'No baseline yet' : `Was ${baselineDaysLate} before Nudge`}
            />
          </div>
        </section>
      ))}
    </div>
  );
}

function Stat({ label, value, note, tone }) {
  return (
    <Card size="sm">
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className={tone === 'warn' ? 'text-xl text-red-600 dark:text-red-400' : 'text-xl'}>
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-muted-foreground text-xs">{note}</CardContent>
    </Card>
  );
}
