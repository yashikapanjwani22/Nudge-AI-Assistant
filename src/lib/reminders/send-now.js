import { diffDays } from '../dates.js';

/**
 * Stage 10: an invoice that is already overdue when it's added (or that nobody has
 * chased yet) shouldn't wait for the next scheduled slot. Its first open reminder can
 * go now: Approve & send with Gmail, or Copy → "I sent it".
 *
 * Why: in the SYNTHETIC cohort the biggest drop was "sent the first reminder", and
 * the page said only "3 reminders are scheduled", while Approve & send stayed hidden
 * until the hourly job moved the reminder to "waiting for your OK" (next 9 a.m.).
 *
 * @param {{
 *   status: string,
 *   dueDate: string,
 *   today: string,
 *   reminders: Array<{ id: string, step: number, status: string }>,
 * }} input display status ('unpaid' | 'overdue' | 'paid' | 'cancelled'), dates as YYYY-MM-DD
 * @returns {{ reminderId: string, step: number, daysOverdue: number } | null}
 */
export function sendNowCandidate({ status, dueDate, today, reminders }) {
  if (status !== 'unpaid' && status !== 'overdue') return null;
  const daysOverdue = diffDays(dueDate, today);
  if (daysOverdue <= 0) return null;
  if (reminders.some((r) => r.status === 'sent' || r.status === 'sending')) return null;
  const next = [...reminders]
    .sort((a, b) => a.step - b.step)
    .find((r) => r.status === 'scheduled' || r.status === 'pending_approval');
  return next ? { reminderId: next.id, step: next.step, daysOverdue } : null;
}
