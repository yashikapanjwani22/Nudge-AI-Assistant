import { addDays, diffDays, formatLongDate, formatMoney } from '../dates.js';

/**
 * Deterministic reminder drafts. Used for demo data, and as the fallback when the
 * LLM is unavailable, so a reminder can always be scheduled.
 *
 * Follows the PRD draft rules: under 120 words; invoice number, amount, due date and
 * payment instructions in the body; good faith in steps 0–1; never apologetic or needy;
 * step 2 asks for a specific payment date; step 3 is a final notice; no legal threats;
 * pause-work and late-fee lines only when the user enabled them.
 */

/** @typedef {'friendly' | 'balanced' | 'firm'} Tone */

/**
 * @typedef {object} DraftInput
 * @property {number} step 0–3
 * @property {Tone} tone
 * @property {string} sendDate YYYY-MM-DD the reminder goes out (sender's timezone)
 * @property {{ invoiceNumber: string, amount: number, currency: string, dueDate: string, paymentInstructions?: string | null }} invoice
 * @property {{ name: string }} client
 * @property {{ fullName?: string | null, businessName?: string | null, allowPauseMention?: boolean, allowLateFeeMention?: boolean }} sender
 */

const OPENERS = {
  0: {
    friendly: 'Hope all is well! A quick heads-up so nothing sneaks up on anyone.',
    balanced: 'A quick heads-up ahead of the due date.',
    firm: 'A reminder ahead of the due date.',
  },
  1: {
    friendly: 'Hope you’re having a good week! Sending this in case it slipped through.',
    balanced: 'I’m following up on the invoice below.',
    firm: 'I’m writing about the outstanding invoice below.',
  },
  2: {
    friendly: 'Following up on my earlier note about this invoice.',
    balanced: 'I’m following up again on this invoice, which is still open.',
    firm: 'This invoice is still unpaid, and I haven’t had an update.',
  },
  3: {
    friendly: 'This is my final reminder about this invoice.',
    balanced: 'This is a final notice about this invoice.',
    firm: 'This is a final notice about this overdue invoice.',
  },
};

const ASKS = {
  0: {
    friendly: 'Nothing needed yet, just making sure it’s on your radar.',
    balanced: 'Please let me know if you need anything from me before then.',
    firm: 'Please make sure it’s scheduled for payment by then.',
  },
  1: {
    friendly: 'Could you take a look when you get a moment?',
    balanced: 'Could you confirm when it will be paid?',
    firm: 'Please arrange payment as soon as possible.',
  },
  2: {
    friendly: 'Could you let me know the date I can expect payment?',
    balanced: 'Could you reply with the date payment will go out?',
    firm: 'Please reply by return with a confirmed payment date.',
  },
  3: {
    friendly: 'Could you settle it this week, or let me know if something’s holding it up?',
    balanced: 'Please settle it within 7 days, or let me know what’s holding it up.',
    firm: 'Please settle it within 7 days.',
  },
};

const SUBJECTS = {
  0: (n) => `Upcoming: invoice ${n}`,
  1: (n, overdue) => (overdue ? `Invoice ${n} – friendly reminder` : `Invoice ${n} is due today`),
  2: (n) => `Invoice ${n} – payment date?`,
  3: (n) => `Final notice: invoice ${n}`,
};

/**
 * @param {DraftInput} input
 * @returns {{ subject: string, body: string }}
 */
export function draftFromTemplate({ step, tone, sendDate, invoice, client, sender }) {
  const amount = formatMoney(invoice.amount, invoice.currency);
  const due = formatLongDate(invoice.dueDate);
  const daysLate = diffDays(invoice.dueDate, sendDate);

  const status =
    daysLate < 0 ? `is due on ${due}` : daysLate === 0 ? `is due today (${due})` : `was due on ${due}`;

  const lines = [
    `Hi ${greetingName(client.name)},`,
    '',
    OPENERS[step][tone],
    '',
    `Invoice ${invoice.invoiceNumber} for ${amount} ${status}.`,
  ];
  if (invoice.paymentInstructions?.trim())
    lines.push(`Payment details: ${invoice.paymentInstructions.trim()}`);
  lines.push('', ASKS[step][tone]);

  if (step === 3 && sender.allowPauseMention) {
    lines.push(
      `If it isn’t settled by ${formatLongDate(addDays(sendDate, 7))}, I’ll need to pause further work until it is.`,
    );
  }
  if (step === 3 && sender.allowLateFeeMention) {
    lines.push('As set out in our terms, a late fee may apply after that.');
  }

  lines.push('', tone === 'firm' ? 'Regards,' : 'Thanks,');
  const signature = [sender.fullName, sender.businessName].filter(Boolean).join('\n');
  if (signature) lines.push(signature);

  return { subject: SUBJECTS[step](invoice.invoiceNumber, daysLate > 0), body: lines.join('\n') };
}

/** "Acme Studio" → "Acme Studio"; "jane doe" → "Jane". Company names are kept whole. */
function greetingName(name) {
  const trimmed = name.trim();
  const words = trimmed.split(/\s+/);
  const looksLikePerson = words.length === 2 && !/\b(ltd|llc|inc|studio|agency|co|gmbh|pvt)\b/i.test(trimmed);
  const first = looksLikePerson ? words[0] : trimmed;
  return first.charAt(0).toUpperCase() + first.slice(1);
}
