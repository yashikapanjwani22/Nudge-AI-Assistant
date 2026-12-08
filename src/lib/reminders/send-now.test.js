import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sendNowCandidate } from './send-now.js';

const seq = (...statuses) => statuses.map((status, i) => ({ id: `r${i + 1}`, step: i + 1, status }));
const base = { status: 'overdue', dueDate: '2026-11-25', today: '2026-12-07' };

test('an overdue invoice with nothing sent offers its first open reminder now', () => {
  assert.deepEqual(sendNowCandidate({ ...base, reminders: seq('scheduled', 'scheduled', 'scheduled') }), {
    reminderId: 'r1',
    step: 1,
    daysOverdue: 12,
  });
});

test('skipped steps are passed over; waiting-for-approval counts as open', () => {
  assert.equal(
    sendNowCandidate({ ...base, reminders: seq('skipped', 'pending_approval', 'scheduled') })?.reminderId,
    'r2',
  );
});

test('order comes from the step, not the array', () => {
  const reminders = seq('scheduled', 'scheduled').reverse();
  assert.equal(sendNowCandidate({ ...base, reminders })?.step, 1);
});

test('no prompt once a reminder went out, or is going out', () => {
  assert.equal(sendNowCandidate({ ...base, reminders: seq('sent', 'scheduled') }), null);
  assert.equal(sendNowCandidate({ ...base, reminders: seq('sending', 'scheduled') }), null);
});

test('no prompt before or on the due date, or for closed invoices', () => {
  const reminders = seq('scheduled');
  assert.equal(sendNowCandidate({ ...base, today: '2026-11-25', reminders }), null);
  assert.equal(sendNowCandidate({ ...base, status: 'unpaid', today: '2026-11-20', reminders }), null);
  assert.equal(sendNowCandidate({ ...base, status: 'paid', reminders }), null);
  assert.equal(sendNowCandidate({ ...base, status: 'cancelled', reminders }), null);
});

test('no prompt when every reminder is closed', () => {
  assert.equal(sendNowCandidate({ ...base, reminders: seq('cancelled', 'skipped') }), null);
});
