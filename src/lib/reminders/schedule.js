import { addDays, dateInTz, diffDays, zonedTime } from '../dates.js';

/** Reminders go out at 09:00 in the freelancer's timezone. */
export const SEND_HOUR = 9;
/** The optional pre-due heads-up (step 0) is sent this many days before the due date. */
export const HEADS_UP_OFFSET = -3;

/**
 * @typedef {{ step: number, sendDate: string, scheduledFor: string }} PlannedReminder
 */

/**
 * Plans the reminder sequence for one invoice.
 *
 * - Steps 1..n use `offsets` (days relative to the due date, ascending).
 * - If the invoice is already late enough that step 1's slot has passed, the whole
 *   sequence is shifted forward to start at the next 09:00, keeping the gaps.
 *   That way an overdue invoice still gets friendly → firm → final, never a
 *   final notice out of the blue.
 * - Step 0 (heads-up) is added only if enabled and still in the future.
 *
 * @param {{ dueDate: string, offsets: number[], headsUp: boolean, timeZone: string, now?: Date }} input
 * @returns {{ reminders: PlannedReminder[], shiftedByDays: number }}
 */
export function planReminders({ dueDate, offsets, headsUp, timeZone, now = new Date() }) {
  const slot = (isoDate) => zonedTime(isoDate, SEND_HOUR, timeZone);

  const today = dateInTz(now, timeZone);
  const nextSlotDate = slot(today) > now ? today : addDays(today, 1);

  const firstDate = addDays(dueDate, offsets[0]);
  const shiftedByDays = slot(firstDate) > now ? 0 : diffDays(firstDate, nextSlotDate);

  /** @type {PlannedReminder[]} */
  const reminders = [];

  if (headsUp && shiftedByDays === 0) {
    const sendDate = addDays(dueDate, HEADS_UP_OFFSET);
    const at = slot(sendDate);
    if (at > now) reminders.push({ step: 0, sendDate, scheduledFor: at.toISOString() });
  }

  offsets.forEach((offset, i) => {
    const sendDate = addDays(dueDate, offset + shiftedByDays);
    reminders.push({ step: i + 1, sendDate, scheduledFor: slot(sendDate).toISOString() });
  });

  return { reminders, shiftedByDays };
}
