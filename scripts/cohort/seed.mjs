/**
 * SYNTHETIC cohort, day 0: 30 test freelancers sign up and use Nudge through the
 * real code paths (validation schemas, services, RLS, Gemini drafting and PDF
 * extraction, analytics). Behaviour comes from ./model.mjs (documented assumptions).
 *
 *   npm run cohort:seed              refuses if a cohort already exists
 *   npm run cohort:seed -- --reset   deletes the existing cohort first
 *
 * Safety: client addresses are on the reserved .test domain, nobody connects Gmail
 * (review mode, manual sending only), and the digest skips is_synthetic accounts, so
 * nothing is ever emailed. Accounts are NOT demo: they appear in analytics, tagged
 * is_synthetic, so they can be analysed and filtered.
 *
 * Writes docs/cohort/run-day0.json (per-user outcomes and measured timings).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { addDays, dateInTz } from '@/lib/dates';
import { feedbackSchema, invoiceSchema, onboardingSchema, reminderEditSchema } from '@/lib/validation';
import { completeOnboarding, submitFeedback } from '@/server/services/profile';
import { createInvoiceWithReminders, extractStoredInvoice } from '@/server/services/invoices';
import { regenerateReminder, updateReminderDraft } from '@/server/services/reminders';
import { markReminderSentManually } from '@/server/services/sender';
import { track, updatePerson } from '@/lib/analytics/server';
import {
  CLIENTS,
  COHORT_SEED,
  COHORT_SIZE,
  EDITS,
  EMAIL_DOMAIN,
  FEEDBACK,
  FIRST_NAMES,
  LAST_NAMES,
  PERSONAS,
  rng,
} from './model.mjs';
import { admin, deleteCohort, listCohort, paceAi, signInWithPassword } from './lib.mjs';

const FIXTURES = new URL('../ai-eval/fixtures/', import.meta.url);
const PDF_FIXTURES = ['1-clean-usd', '2-inr-gst-total', '3-eur-net30', '4-gbp-two-emails', '5-injection'];
const expected = JSON.parse(await readFile(new URL('expected.json', FIXTURES), 'utf8'));
const PER_USD = { USD: 1, GBP: 0.79, EUR: 0.92, INR: 83, AUD: 1.5, SGD: 1.34 };

// ── guard: one cohort at a time ──
const existing = await listCohort();
if (existing.length) {
  if (!process.argv.includes('--reset')) {
    console.info(
      `A synthetic cohort of ${existing.length} already exists. Re-run with --reset to replace it.`,
    );
    process.exit(1);
  }
  console.info(`Deleting the existing cohort (${existing.length})…`);
  await deleteCohort();
}

const r = rng(COHORT_SEED);
const order = Object.entries(PERSONAS).flatMap(([key, p]) => Array(p.share).fill(key));
for (let i = order.length - 1; i > 0; i--) {
  const j = Math.floor(r.next() * (i + 1));
  [order[i], order[j]] = [order[j], order[i]];
}
if (order.length !== COHORT_SIZE) throw new Error('persona shares must add up to COHORT_SIZE');

const ms = (start) => Date.now() - start;
const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
let pdfTurn = 0;

/** A synthetic invoice typed in by hand. */
function typedInvoice(persona, profile, today, overdue, n) {
  const currency = r.pick(persona.currencies);
  const usd = r.int(persona.amount[0], persona.amount[1]);
  const round = currency === 'INR' ? 100 : 10;
  const amount = Math.round((usd * PER_USD[currency]) / round) * round;
  const dueDate = overdue ? addDays(today, -r.int(3, 25)) : addDays(today, r.int(2, 14));
  const client = r.pick(CLIENTS);
  return {
    clientName: client,
    clientEmail: `accounts@${slug(client)}.test`,
    invoiceNumber: `${r.pick(['INV', 'A', '2026'])}-${r.int(100, 999)}${n > 1 ? `-${n}` : ''}`,
    amount: String(amount),
    currency,
    issueDate: addDays(dueDate, -r.pick([14, 30])),
    dueDate,
    paymentInstructions: r.chance(0.5) ? 'Bank transfer, details on the invoice' : '',
    reminderOffsets: profile.reminder_offsets.map(String),
    headsUp: '',
  };
}

/**
 * Upload → extract (real Gemini call) → the user fixes what's missing → save.
 * The fixture's client email domain (.example) is changed to .test before saving,
 * as a user correcting the field would.
 */
async function pdfInvoice(user, profile, persona, today, out) {
  const id = PDF_FIXTURES[pdfTurn++ % PDF_FIXTURES.length];
  const path = `${profile.id}/${randomUUID()}.pdf`;
  const bytes = await readFile(new URL(`${id}.pdf`, FIXTURES));
  const up = await user.storage
    .from('invoices')
    .upload(path, new Blob([bytes], { type: 'application/pdf' }), { contentType: 'application/pdf' });
  if (up.error) throw new Error(`upload: ${up.error.message}`);

  const t = Date.now();
  const result = await extractStoredInvoice(user, profile, path);
  out.extract = { fixture: id, ok: result.ok, ms: ms(t) };
  await paceAi();
  if (!result.ok) {
    out.extract.message = result.message;
    return {
      values: typedInvoice(persona, profile, today, r.chance(persona.p.overdue), 1),
      meta: { source: 'manual' },
    };
  }
  const want = expected[id];
  const values = { ...result.values };
  const fixed = [];
  for (const f of ['clientName', 'clientEmail', 'invoiceNumber', 'amount', 'currency', 'dueDate']) {
    if (!values[f]) {
      values[f] = want[f];
      fixed.push(f);
    }
  }
  values.clientEmail = String(values.clientEmail).replace(/\.example$/i, '.test');
  if (!values.clientEmail.endsWith('.test')) values.clientEmail = `accounts@${slug(values.clientName)}.test`;
  out.extract.fieldsFilledByUser = fixed;
  return {
    values: {
      ...values,
      amount: String(values.amount),
      reminderOffsets: profile.reminder_offsets.map(String),
      headsUp: '',
    },
    meta: { source: 'pdf', pdfPath: path, extractionConfidence: result.confidence },
  };
}

/** Adds one invoice and plays the review / edit / send choices on its first reminder. */
async function addInvoice(user, profile, key, persona, n) {
  const today = dateInTz(new Date(), profile.timezone);
  const out = { n };
  const usePdf = r.chance(persona.p.pdf);
  const { values, meta } = usePdf
    ? await pdfInvoice(user, profile, persona, today, out)
    : {
        values: typedInvoice(persona, profile, today, r.chance(persona.p.overdue), n),
        meta: { source: 'manual' },
      };

  const input = invoiceSchema.parse(values);
  const t = Date.now();
  const { invoiceId } = await createInvoiceWithReminders(user, profile, input, meta);
  out.source = meta.source;
  out.saveMs = ms(t);
  out.overdue = input.dueDate < today;
  await paceAi();

  const { data: reminders } = await user
    .from('reminders')
    .select('id, step, status, subject, body, ai_generated')
    .eq('invoice_id', invoiceId)
    .order('step');
  out.aiDrafts = reminders.filter((x) => x.ai_generated).length;
  out.drafts = reminders.length;
  const first = reminders.find((x) => x.status === 'scheduled');

  out.reviewed = r.chance(persona.p.review);
  if (out.reviewed && first) {
    if (r.chance(persona.p.regenerate)) {
      const res = await regenerateReminder(user, profile, {
        reminderId: first.id,
        tone: persona.p.regenerateTone,
      });
      out.regenerated = { tone: persona.p.regenerateTone, aiGenerated: res?.aiGenerated ?? null };
      await paceAi();
    }
    if (r.chance(persona.p.edit)) {
      const { data: cur } = await user.from('reminders').select('subject, body').eq('id', first.id).single();
      const edit = reminderEditSchema.parse({
        reminderId: first.id,
        subject: cur.subject,
        body: EDITS[key](cur.body),
      });
      out.edited = await updateReminderDraft(user, edit);
    }
  }
  // The invoice is already late, so the first reminder can go today ("Copy" → "I sent it").
  if (out.overdue && first && r.chance(persona.p.sendNow)) {
    out.sentToday = (await markReminderSentManually(profile.id, first.id)).ok;
  }
  return out;
}

const results = [];
const counters = Object.fromEntries(Object.keys(PERSONAS).map((k) => [k, 0]));
for (const [i, key] of order.entries()) {
  const persona = PERSONAS[key];
  const num = String(++counters[key]).padStart(2, '0');
  const fullName = `${FIRST_NAMES[i % FIRST_NAMES.length]} ${r.pick(LAST_NAMES)}`;
  const email = `${key}-${num}@${EMAIL_DOMAIN}`;
  const out = { user: `${key}-${num}`, persona: persona.label };
  results.push(out);
  process.stdout.write(`${out.user}: `);

  // Sign-up (stands in for Google sign-in, which a script can't do).
  const password = randomBytes(24).toString('base64url');
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { cohort: 'synthetic', persona: key },
    user_metadata: { full_name: fullName },
  });
  if (error) throw error;
  const uid = created.user.id;
  const flag = await admin.from('profiles').update({ is_synthetic: true }).eq('id', uid);
  if (flag.error) throw new Error(`flag: ${flag.error.message}`);
  const user = await signInWithPassword(email, password);
  track('sign_up_completed', { id: uid, is_synthetic: true }, { method: 'synthetic' });
  updatePerson(uid, {
    setOnce: { signup_date: created.user.created_at },
    set: { is_synthetic: true, persona: persona.label },
  });

  const load = async () => (await user.from('profiles').select('*').single()).data;
  let profile = await load();

  out.onboarded = r.chance(persona.p.onboard);
  if (!out.onboarded) {
    console.info('signed up, left during onboarding');
    continue;
  }
  const v = onboardingSchema.parse({
    fullName,
    businessName: r.chance(0.4) ? `${fullName.split(' ')[1]} Studio` : '',
    timeZone: r.pick(persona.timeZones),
    defaultTone: r.pick(persona.tones),
    approvalMode: 'review', // auto-send needs Gmail, which a synthetic account never connects
    baselineInvoicesPerMonth: String(r.int(...persona.invoicesPerMonth)),
    baselineDaysLate: String(r.int(...persona.baselineDaysLate)),
    currentInvoiceTool: r.pick(persona.tools),
  });
  await completeOnboarding(user, profile, v);
  profile = await load();

  out.activated = r.chance(persona.p.addInvoice);
  if (!out.activated) {
    console.info('onboarded, no invoice');
    continue;
  }
  out.invoices = [await addInvoice(user, profile, key, persona, 1)];
  if (r.chance(persona.p.secondInvoice)) out.invoices.push(await addInvoice(user, profile, key, persona, 2));

  if (r.chance(persona.p.feedback)) {
    const rating = r.int(...persona.p.rating);
    const text = r.pick(FEEDBACK[rating] ?? ['']);
    await submitFeedback(
      user,
      profile,
      feedbackSchema.parse({ rating: String(rating), text, page: '/dashboard' }),
    );
    out.feedback = rating;
  }
  console.info(
    out.invoices
      .map(
        (x) =>
          `${x.source}${x.extract ? `(extract ${x.extract.ok ? 'ok' : 'failed'})` : ''} saved ${x.saveMs}ms${x.sentToday ? ', sent' : ''}`,
      )
      .join(' + '),
  );
}

await mkdir(new URL('../../docs/cohort/', import.meta.url), { recursive: true });
await writeFile(
  new URL('../../docs/cohort/run-day0.json', import.meta.url),
  `${JSON.stringify({ label: 'SYNTHETIC', seed: COHORT_SEED, ranAt: new Date().toISOString(), results }, null, 2)}\n`,
);
console.info(`\nDone: ${results.length} synthetic users. Outcomes in docs/cohort/run-day0.json`);
