import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planReminders } from './schedule.js';
import { draftFromTemplate } from './templates.js';
import { zonedTime, dateInTz } from '../dates.js';
import { invoiceSchema, formDataToObject } from '../validation.js';

test('zonedTime: 09:00 in Asia/Kolkata is 03:30 UTC', () => {
  assert.equal(zonedTime('2026-12-10', 9, 'Asia/Kolkata').toISOString(), '2026-12-10T03:30:00.000Z');
});

test('zonedTime: handles DST (New York, summer vs winter)', () => {
  assert.equal(zonedTime('2026-07-01', 9, 'America/New_York').toISOString(), '2026-07-01T13:00:00.000Z');
  assert.equal(zonedTime('2026-12-01', 9, 'America/New_York').toISOString(), '2026-12-01T14:00:00.000Z');
});

test('planReminders: future invoice keeps offsets; heads-up added when enabled', () => {
  const now = new Date('2026-12-06T12:00:00Z');
  const { reminders, shiftedByDays } = planReminders({
    dueDate: '2026-12-20',
    offsets: [0, 7, 14],
    headsUp: true,
    timeZone: 'UTC',
    now,
  });
  assert.equal(shiftedByDays, 0);
  assert.deepEqual(
    reminders.map((r) => [r.step, r.sendDate]),
    [
      [0, '2026-12-17'],
      [1, '2026-12-20'],
      [2, '2026-12-27'],
      [3, '2027-01-03'],
    ],
  );
});

test('planReminders: overdue invoice shifts the whole sequence to the next 09:00, keeping gaps', () => {
  const now = new Date('2026-12-06T12:00:00Z'); // after 09:00 UTC → next slot is tomorrow
  const { reminders, shiftedByDays } = planReminders({
    dueDate: '2026-11-20',
    offsets: [0, 7, 14],
    headsUp: true,
    timeZone: 'UTC',
    now,
  });
  assert.equal(shiftedByDays, 17);
  assert.deepEqual(
    reminders.map((r) => [r.step, r.sendDate]),
    [
      [1, '2026-12-07'],
      [2, '2026-12-14'],
      [3, '2026-12-21'],
    ],
    'no heads-up for an overdue invoice',
  );
});

test('planReminders: every scheduled time is in the future', () => {
  const now = new Date();
  const { reminders } = planReminders({
    dueDate: dateInTz(now, 'Pacific/Auckland'),
    offsets: [0, 7, 14],
    headsUp: false,
    timeZone: 'Pacific/Auckland',
    now,
  });
  for (const r of reminders) assert.ok(new Date(r.scheduledFor) > now, `${r.step} is in the future`);
});

const baseDraft = {
  tone: /** @type {const} */ ('balanced'),
  invoice: {
    invoiceNumber: 'INV-1042',
    amount: 1800,
    currency: 'USD',
    dueDate: '2026-11-20',
    paymentInstructions: 'Bank transfer to ACME 12345',
  },
  client: { name: 'Acme Studio' },
  sender: { fullName: 'Maya Rao', businessName: 'Rao Design' },
};

test('templates: every step × tone is under 120 words and has the required facts', () => {
  for (const step of [0, 1, 2, 3]) {
    for (const tone of /** @type {const} */ (['friendly', 'balanced', 'firm'])) {
      const { subject, body } = draftFromTemplate({
        ...baseDraft,
        tone,
        step,
        sendDate: step === 0 ? '2026-11-17' : '2026-12-04',
        sender: { ...baseDraft.sender, allowPauseMention: true, allowLateFeeMention: true },
      });
      const words = body.split(/\s+/).filter(Boolean).length;
      assert.ok(words < 120, `step ${step} ${tone}: ${words} words`);
      for (const fact of ['INV-1042', '$1,800', '20 November 2026', 'Bank transfer to ACME 12345']) {
        assert.ok(body.includes(fact), `step ${step} ${tone} missing ${fact}`);
      }
      assert.ok(subject.includes('INV-1042'));
      assert.doesNotMatch(body, /sorry|apologi[sz]e|legal action|lawyer|court/i);
    }
  }
});

test('templates: pause and late-fee lines appear only when enabled, and only in step 3', () => {
  const off = draftFromTemplate({ ...baseDraft, step: 3, sendDate: '2026-12-04' }).body;
  assert.doesNotMatch(off, /pause|late fee/i);
  const step2 = draftFromTemplate({
    ...baseDraft,
    step: 2,
    sendDate: '2026-11-27',
    sender: { ...baseDraft.sender, allowPauseMention: true, allowLateFeeMention: true },
  }).body;
  assert.doesNotMatch(step2, /pause|late fee/i);
});

test('invoiceSchema: parses a FormData submission', () => {
  const fd = new FormData();
  for (const [k, v] of Object.entries({
    clientName: ' Acme ',
    clientEmail: 'AP@Acme.com',
    invoiceNumber: '1042',
    amount: '1800.50',
    currency: 'USD',
    issueDate: '',
    dueDate: '2026-12-20',
    paymentInstructions: '',
  }))
    fd.set(k, v);
  fd.append('reminderOffsets[]', '0');
  fd.append('reminderOffsets[]', '7');
  const parsed = invoiceSchema.parse(formDataToObject(fd));
  assert.equal(parsed.clientEmail, 'ap@acme.com');
  assert.equal(parsed.amount, 1800.5);
  assert.deepEqual(parsed.reminderOffsets, [0, 7]);
  assert.equal(parsed.headsUp, false);
  assert.equal(parsed.issueDate, undefined);
});

test('invoiceSchema: rejects offsets that do not go up', () => {
  const r = invoiceSchema.safeParse({
    clientName: 'A',
    clientEmail: 'a@b.co',
    invoiceNumber: '1',
    amount: 1,
    currency: 'USD',
    dueDate: '2026-12-20',
    reminderOffsets: [7, 7],
  });
  assert.equal(r.success, false);
});
