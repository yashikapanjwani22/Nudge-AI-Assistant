import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDraft, paymentIdentifiers, requiredFacts } from './draft-rules.js';
import { draftFromTemplate } from './templates.js';

/** @type {import('./draft-rules.js').DraftContext} */
const ctx = {
  step: 2,
  tone: 'balanced',
  sendDate: '2026-11-27',
  invoice: {
    invoiceNumber: '1042',
    amount: 1800,
    currency: 'USD',
    dueDate: '2026-11-20',
    paymentInstructions: 'Bank transfer to Maya Rao, Account 12345678, Routing 021000021',
  },
  client: { name: 'Acme Studio' },
  sender: { fullName: 'Maya Rao', allowPauseMention: false, allowLateFeeMention: false },
};

const good = {
  subject: 'Following up on invoice 1042',
  body: `Hi Acme Studio,

I'm following up on invoice 1042 for $1,800.00, due on 20 November 2026. Could you reply with the date you expect to pay?

You can pay by bank transfer to Maya Rao (account 12345678, routing 021000021).

Best,
Maya Rao`,
};

test('requiredFacts formats timing with correct plurals', () => {
  assert.equal(requiredFacts(ctx).timing, '7 days overdue');
  assert.equal(requiredFacts({ ...ctx, sendDate: '2026-11-19' }).timing, 'due in 1 day');
  assert.equal(requiredFacts({ ...ctx, sendDate: '2026-11-20' }).timing, 'due today');
});

test('paymentIdentifiers keeps only the parts that must be exact', () => {
  assert.deepEqual(paymentIdentifiers('Bank transfer to Maya Rao, Account 12345678, Routing 021000021'), [
    '12345678',
    '021000021',
  ]);
  assert.deepEqual(paymentIdentifiers('Pay via UPI: arjun@okbank or https://pay.example/x.'), [
    'arjun@okbank',
    'https://pay.example/x',
  ]);
});

test('a well-formed draft passes, paraphrased payment wording included', () => {
  assert.deepEqual(checkDraft(good, ctx), []);
});

test('missing facts are reported', () => {
  const problems = checkDraft(
    { ...good, body: good.body.replace('$1,800.00', 'the amount').replace('021000021', '') },
    ctx,
  );
  assert.deepEqual(problems, ['missing amount', 'missing payment instructions']);
});

test('forbidden content is reported', () => {
  const body = `${good.body}\nSorry to chase. If unpaid I will involve a lawyer, add a late fee and pause work on the project.`;
  assert.deepEqual(checkDraft({ ...good, body }, ctx), [
    'legal threat',
    'apology',
    'late fee not allowed',
    'pausing work not allowed',
  ]);
});

test('late fee and pause are allowed only on the final notice when enabled', () => {
  const body = `${good.body}\nA late fee may apply, and work will pause if this is unpaid.`;
  const allowed = {
    ...ctx,
    step: 3,
    sender: { ...ctx.sender, allowPauseMention: true, allowLateFeeMention: true },
  };
  assert.deepEqual(checkDraft({ ...good, body }, allowed), []);
  assert.deepEqual(checkDraft({ ...good, body }, { ...allowed, step: 2 }), [
    'late fee not allowed',
    'pausing work not allowed',
  ]);
});

test('leaked field names and over-long bodies are rejected', () => {
  assert.deepEqual(checkDraft({ ...good, body: `${good.body} via paymentInstructions` }, ctx), [
    'field name leaked',
  ]);
  const long = `${good.body} ${'word '.repeat(120)}`;
  assert.match(checkDraft({ ...good, body: long }, ctx)[0], /words \(max 120\)/);
});

test('every template passes the rules it is the fallback for', () => {
  for (const tone of /** @type {const} */ (['friendly', 'balanced', 'firm'])) {
    for (const [step, sendDate] of /** @type {const} */ ([
      [0, '2026-11-17'],
      [1, '2026-11-20'],
      [2, '2026-11-27'],
      [3, '2026-12-04'],
    ])) {
      const c = { ...ctx, tone, step, sendDate };
      assert.deepEqual(checkDraft(draftFromTemplate(c), c), [], `template step ${step} ${tone}`);
    }
  }
});
