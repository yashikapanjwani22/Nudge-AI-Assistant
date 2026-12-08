/**
 * SYNTHETIC cohort, a later day: run once per real day after the seed (or not at all).
 * For each synthetic user, through the same services as the app:
 *   - a reminder that has fallen due (the hourly job moved it to "waiting for your OK")
 *     is sent by hand with the persona's sendNow probability
 *   - an unpaid invoice that has had ≥1 reminder gets paid with a daily chance, and
 *     the user answers "Did Nudge help?"
 *
 *   npm run cohort:advance
 *
 * Seeded by the date, so re-running on the same day replays the same choices (and
 * changes nothing: sent reminders and paid invoices are no longer open).
 */
import { appendFile, mkdir } from 'node:fs/promises';
import { dateInTz } from '@/lib/dates';
import { answerNudgeHelped, markInvoicePaid } from '@/server/services/invoices';
import { markReminderSentManually } from '@/server/services/sender';
import { COHORT_SEED, DAILY_PAY_CHANCE_AFTER_REMINDER, PERSONAS, rng } from './model.mjs';
import { listCohort, signInAs } from './lib.mjs';

const today = new Date().toISOString().slice(0, 10);
const r = rng(COHORT_SEED + Number(today.replaceAll('-', '')));
const cohort = await listCohort();
if (!cohort.length) {
  console.info('No synthetic cohort. Run npm run cohort:seed first.');
  process.exit(1);
}

const log = { label: 'SYNTHETIC', day: today, sent: 0, paid: 0 };
for (const { id, persona: key } of cohort) {
  const persona = PERSONAS[key];
  const user = await signInAs(id);
  const { data: profile } = await user.from('profiles').select('*').single();
  if (!profile?.onboarded_at) continue;

  const { data: due } = await user
    .from('reminders')
    .select('id, invoice_id, step')
    .in('status', ['pending_approval', 'scheduled'])
    .lte('scheduled_for', new Date().toISOString())
    .order('step');
  const seen = new Set();
  for (const rem of due ?? []) {
    if (seen.has(rem.invoice_id)) continue; // one per invoice per day
    seen.add(rem.invoice_id);
    if (r.chance(persona.p.sendNow) && (await markReminderSentManually(id, rem.id)).ok) log.sent++;
  }

  const { data: invoices } = await user
    .from('invoices')
    .select('id, reminders(status)')
    .eq('status', 'unpaid')
    .neq('source', 'demo');
  for (const inv of invoices ?? []) {
    if (!inv.reminders.some((x) => x.status === 'sent')) continue;
    if (!r.chance(DAILY_PAY_CHANCE_AFTER_REMINDER)) continue;
    const res = await markInvoicePaid(user, profile, {
      invoiceId: inv.id,
      paidOn: dateInTz(new Date(), profile.timezone),
    });
    if (!res) continue;
    log.paid++;
    if (r.chance(0.7)) await answerNudgeHelped(user, profile, { invoiceId: inv.id, helped: r.chance(0.65) });
  }
}

await mkdir(new URL('../../docs/cohort/', import.meta.url), { recursive: true });
await appendFile(new URL('../../docs/cohort/advance-log.jsonl', import.meta.url), `${JSON.stringify(log)}\n`);
console.info(`${today}: ${log.sent} reminders sent by hand, ${log.paid} invoices paid (SYNTHETIC).`);
