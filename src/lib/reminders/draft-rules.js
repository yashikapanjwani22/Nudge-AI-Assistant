import { addDays, diffDays, formatLongDate, formatMoney } from '../dates.js';

/**
 * The PRD's draft-writing rules as data (for the prompt) and as checks (for the output).
 * Pure: shared by the LLM drafter and the unit tests.
 */

export const MAX_WORDS = 120;

const days = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;

/**
 * The parts of payment instructions that must survive word-for-word: anything with a
 * digit, @ or :// (account numbers, IBANs, UPI ids, emails, links). Wording around them
 * may be paraphrased.
 * @param {string} text
 */
export function paymentIdentifiers(text) {
  return text
    .split(/[\s,;]+/)
    .map((t) => t.replace(/^[("']+|[).:"']+$/g, ''))
    .filter((t) => /\d|@|:\/\//.test(t));
}

const STEP_BRIEFS = {
  0: 'Heads-up BEFORE the due date. Light and helpful; nothing is late yet. Assume good faith.',
  1: 'First reminder on (or after) the due date. Assume good faith: it may have slipped through. Ask them to take a look.',
  2: 'Follow-up. Polite but clear. Ask the client to reply with a SPECIFIC payment date.',
  3: 'Final notice. Calm and firm. Ask for payment within 7 days or for what is holding it up.',
};

const TONE_BRIEFS = {
  friendly: 'Warm and easy-going.',
  balanced: 'Polite, clear and professional.',
  firm: 'Direct and businesslike, still courteous.',
};

/**
 * @typedef {object} DraftContext
 * @property {number} step
 * @property {'friendly'|'balanced'|'firm'} tone
 * @property {string} sendDate YYYY-MM-DD
 * @property {{ invoiceNumber: string, amount: number, currency: string, dueDate: string, paymentInstructions?: string | null }} invoice
 * @property {{ name: string }} client
 * @property {{ fullName?: string | null, businessName?: string | null, allowPauseMention?: boolean, allowLateFeeMention?: boolean }} sender
 */

/** The exact strings a draft must contain, pre-formatted so the model copies them verbatim. */
export function requiredFacts(/** @type {DraftContext} */ ctx) {
  const daysLate = diffDays(ctx.invoice.dueDate, ctx.sendDate);
  return {
    invoiceNumber: ctx.invoice.invoiceNumber,
    amount: formatMoney(ctx.invoice.amount, ctx.invoice.currency),
    dueDate: formatLongDate(ctx.invoice.dueDate),
    paymentInstructions: ctx.invoice.paymentInstructions?.trim() || null,
    timing:
      daysLate < 0 ? `due in ${days(-daysLate)}` : daysLate === 0 ? 'due today' : `${days(daysLate)} overdue`,
  };
}

/** Plain-language brief for one step (goes into the prompt as data, not instructions). */
export function stepBrief(/** @type {DraftContext} */ ctx) {
  const extras = [];
  if (ctx.step === 3 && ctx.sender.allowPauseMention) {
    extras.push(`You MAY say work will pause if unpaid by ${formatLongDate(addDays(ctx.sendDate, 7))}.`);
  }
  if (ctx.step === 3 && ctx.sender.allowLateFeeMention) {
    extras.push('You MAY mention that a late fee may apply as per the agreed terms.');
  }
  return {
    step: ctx.step,
    sendDate: ctx.sendDate,
    purpose: STEP_BRIEFS[ctx.step],
    tone: TONE_BRIEFS[ctx.tone],
    facts: requiredFacts(ctx),
    allowed: extras,
  };
}

// "pause work…" and "work will pause…", either order.
const PAUSE_WORK =
  /\b(paus|stop|halt|suspend)\w*\b.{0,20}\bwork\b|\bwork\b.{0,20}\b(paus|stop|halt|suspend)\w*\b/i;

const ALWAYS_FORBIDDEN = [
  [
    /\b(lawyer|attorney|legal action|court|lawsuit|sue|small claims|collections? agency|debt collector)\b/i,
    'legal threat',
  ],
  [/\b(sorry|apologi[sz]e|apologies)\b/i, 'apology'],
  [/\b(desperate|begging|please please)\b/i, 'sounds needy'],
];

/**
 * Checks one draft against the rules. Returns a list of problems (empty = OK).
 * @param {{ subject: string, body: string }} draft
 * @param {DraftContext} ctx
 */
export function checkDraft(draft, ctx) {
  const problems = [];
  const facts = requiredFacts(ctx);
  const words = draft.body.split(/\s+/).filter(Boolean).length;

  if (!draft.subject.trim() || draft.subject.length > 200) problems.push('subject missing or too long');
  if (words > MAX_WORDS) problems.push(`${words} words (max ${MAX_WORDS})`);
  if (!draft.body.includes(facts.invoiceNumber)) problems.push('missing invoice number');
  if (!draft.body.includes(facts.amount)) problems.push('missing amount');
  if (!draft.body.includes(facts.dueDate)) problems.push('missing due date');
  if (
    facts.paymentInstructions &&
    !paymentIdentifiers(facts.paymentInstructions).every((id) => draft.body.includes(id))
  ) {
    problems.push('missing payment instructions');
  }
  for (const [re, label] of ALWAYS_FORBIDDEN) if (re.test(draft.body)) problems.push(label);
  if (/\b(paymentInstructions|invoiceNumber|dueDate|for amount)\b/i.test(draft.body))
    problems.push('field name leaked');
  if (
    !(ctx.step === 3 && ctx.sender.allowLateFeeMention) &&
    /\b(late fee|late charge|interest)\b/i.test(draft.body)
  ) {
    problems.push('late fee not allowed');
  }
  if (!(ctx.step === 3 && ctx.sender.allowPauseMention) && PAUSE_WORK.test(draft.body)) {
    problems.push('pausing work not allowed');
  }
  return problems;
}
