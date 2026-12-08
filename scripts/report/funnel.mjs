/**
 * Activation funnel straight from the database (read-only). Works without Mixpanel,
 * and is the same report for the SYNTHETIC rehearsal and for real users later.
 *
 *   npm run report:funnel                          real users (not demo, not synthetic)
 *   npm run report:funnel -- --synthetic           the SYNTHETIC cohort, split by persona
 *   npm run report:funnel -- --synthetic --out docs/cohort/funnel-day0.md
 *
 * Funnel: signed up → onboarded → added an invoice → first reminder sent → paid.
 * "Sent" is measured only among users who had a reminder they could send (an invoice
 * already overdue when added, or a reminder that has fallen due), so brand-new
 * invoices that simply aren't due yet don't count as a drop-off.
 */
import { writeFile } from 'node:fs/promises';
import { createAdminClient } from '@/lib/supabase/admin';

const args = process.argv.slice(2);
const synthetic = args.includes('--synthetic');
const outIdx = args.indexOf('--out');
const outFile = outIdx >= 0 ? args[outIdx + 1] : null;
const admin = createAdminClient();

/** Reads every row of a query (PostgREST pages at 1000). */
async function all(build) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build().range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}
const inChunks = async (ids, fn) => {
  const out = [];
  for (let i = 0; i < ids.length; i += 100) out.push(...(await fn(ids.slice(i, i + 100))));
  return out;
};

const profiles = await all(() =>
  admin
    .from('profiles')
    .select('id, created_at, onboarded_at, default_tone, baseline_days_late')
    .eq('is_demo', false)
    .eq('is_synthetic', synthetic),
);
const ids = profiles.map((p) => p.id);
const [invoices, reminders, feedback, llm] = await Promise.all([
  inChunks(ids, (c) =>
    all(() =>
      admin
        .from('invoices')
        .select('id, user_id, source, status, due_date, created_at, paid_at')
        .in('user_id', c)
        .neq('source', 'demo'),
    ),
  ),
  inChunks(ids, (c) =>
    all(() =>
      admin
        .from('reminders')
        .select(
          'invoice_id, user_id, step, status, channel, scheduled_for, ai_generated, edited, edit_distance_pct',
        )
        .in('user_id', c),
    ),
  ),
  inChunks(ids, (c) => all(() => admin.from('feedback').select('user_id, rating').in('user_id', c))),
  inChunks(ids, (c) =>
    all(() =>
      admin.from('llm_calls').select('user_id, kind, provider, latency_ms, success').in('user_id', c),
    ),
  ),
]);

/** persona per user (synthetic only: stored in auth app_metadata by the seed). */
const persona = new Map();
if (synthetic) {
  for (const id of ids) {
    const { data } = await admin.auth.admin.getUserById(id);
    persona.set(id, data?.user?.app_metadata?.persona ?? 'unknown');
  }
}

const now = new Date().toISOString();
const by = (rows, key) => rows.reduce((m, x) => m.set(x[key], [...(m.get(x[key]) ?? []), x]), new Map());
const invByUser = by(invoices, 'user_id');
const remByUser = by(reminders, 'user_id');
const invById = new Map(invoices.map((i) => [i.id, i]));
const DAY = 86_400_000;

const users = profiles.map((p) => {
  const inv = invByUser.get(p.id) ?? [];
  const rem = remByUser.get(p.id) ?? [];
  const firstInvoiceAt = inv.map((i) => i.created_at).sort()[0];
  const sendable = rem.some((x) => {
    const i = invById.get(x.invoice_id);
    return x.status === 'sent' || x.scheduled_for <= now || (i && i.due_date < i.created_at.slice(0, 10));
  });
  return {
    id: p.id,
    persona: persona.get(p.id) ?? 'all',
    onboarded: Boolean(p.onboarded_at),
    activated: inv.length > 0,
    activated24h: Boolean(firstInvoiceAt && Date.parse(firstInvoiceAt) - Date.parse(p.created_at) <= DAY),
    sendable,
    sent: rem.some((x) => x.status === 'sent'),
    paid: inv.some((i) => i.status === 'paid'),
  };
});

const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : '–');
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : Math.round((s[s.length / 2 - 1] + s[s.length / 2]) / 2);
};

function funnel(list) {
  const signed = list.length;
  const onboarded = list.filter((u) => u.onboarded).length;
  const activated = list.filter((u) => u.activated).length;
  const eligible = list.filter((u) => u.activated && u.sendable);
  const sent = eligible.filter((u) => u.sent).length;
  const paid = list.filter((u) => u.paid).length;
  return [
    { step: 'Signed up', n: signed, of: signed, base: 'signups' },
    { step: 'Finished onboarding', n: onboarded, of: signed, base: 'signups' },
    { step: 'Added an invoice (activation)', n: activated, of: onboarded, base: 'onboarded' },
    {
      step: 'Sent the first reminder',
      n: sent,
      of: eligible.length,
      base: `activated with a reminder they could send (${eligible.length})`,
    },
    { step: 'Marked an invoice paid', n: paid, of: activated, base: 'activated' },
  ];
}

const lines = [];
const out = (s = '') => lines.push(s);
const label = synthetic ? 'SYNTHETIC cohort' : 'Real users (demo and synthetic excluded)';
out(`# Activation funnel – ${label}`);
out();
if (synthetic) {
  out(
    '> **SYNTHETIC.** Generated by `scripts/cohort` from the assumptions in `scripts/cohort/model.mjs`. Drop-offs reflect those assumptions; timings, AI results and data quality come from the real code paths.',
  );
  out();
}
out(`Generated ${now.slice(0, 16).replace('T', ' ')} UTC · ${users.length} users`);
out();
out('| Step | Users | Conversion | Of |');
out('| --- | ---: | ---: | --- |');
const steps = funnel(users);
for (const s of steps) out(`| ${s.step} | ${s.n} | ${pct(s.n, s.of)} | ${s.base} |`);

const transitions = steps
  .slice(1, 4)
  .map((s) => ({ step: s.step, lost: s.of - s.n, rate: s.of ? s.n / s.of : 1 }));
const worst = transitions.reduce((a, b) => (b.rate < a.rate ? b : a), transitions[0]);
out();
if (users.length)
  out(
    `**Biggest drop-off:** ${worst.step.toLowerCase()} – ${worst.lost} users lost (${Math.round(100 * (1 - worst.rate))}% of the step before).`,
  );
out();
out(
  `Activation within 24 h of sign-up: **${pct(users.filter((u) => u.activated24h).length, users.length)}** of signups (target ≥ 40%).`,
);

if (synthetic) {
  out();
  out('## By persona');
  out();
  out('| Persona | Signed up | Onboarded | Activated | Sent first (of eligible) | Paid |');
  out('| --- | ---: | ---: | ---: | ---: | ---: |');
  const names = { maya: 'P1 Maya', arjun: 'P2 Arjun', sam: 'P3 Sam' };
  for (const [key, name] of Object.entries(names)) {
    const f = funnel(users.filter((u) => u.persona === key));
    out(
      `| ${name} | ${f[0].n} | ${f[1].n} (${pct(f[1].n, f[0].n)}) | ${f[2].n} (${pct(f[2].n, f[1].n)}) | ${f[3].n}/${f[3].of} | ${f[4].n} |`,
    );
  }
}

const sentRem = reminders.filter((x) => x.status === 'sent');
const edited = reminders.filter((x) => x.edited);
out();
out('## Reminders and AI quality');
out();
out(
  `- Invoices: ${invoices.length} (${invoices.filter((i) => i.source === 'pdf').length} from PDF, ${invoices.filter((i) => i.source === 'manual').length} typed)`,
);
out(
  `- Drafts: ${reminders.length}, of which AI-written ${pct(reminders.filter((x) => x.ai_generated).length, reminders.length)} (the rest are templates after an AI failure or the daily limit)`,
);
out(
  `- Drafts edited by the user: ${edited.length}, median edit ${median(edited.map((x) => x.edit_distance_pct ?? 0)) ?? '–'}%`,
);
out(
  `- Reminders sent: ${sentRem.length} (Gmail ${sentRem.filter((x) => x.channel === 'gmail').length}, by hand ${sentRem.filter((x) => x.channel === 'manual').length}); sent unedited ${pct(sentRem.filter((x) => !x.edited).length, sentRem.length)} (target ≥ 50%)`,
);
out(
  `- Invoices with nothing sendable yet (first reminder not due): ${users.filter((u) => u.activated && !u.sendable).length} users`,
);

out();
out('## AI calls (measured)');
out();
out('| Kind | Calls | Success | Median latency |');
out('| --- | ---: | ---: | ---: |');
for (const kind of ['extract', 'draft']) {
  const k = llm.filter((x) => x.kind === kind);
  out(
    `| ${kind} | ${k.length} | ${pct(k.filter((x) => x.success).length, k.length)} | ${median(k.filter((x) => x.success).map((x) => x.latency_ms)) ?? '–'} ms |`,
  );
}

out();
out(
  `Feedback: ${feedback.length} ratings, average ${feedback.length ? (feedback.reduce((a, f) => a + f.rating, 0) / feedback.length).toFixed(1) : '–'} (guardrail ≥ 4.0)`,
);

const md = `${lines.join('\n')}\n`;
if (outFile) {
  await writeFile(outFile, md);
  console.info(`Wrote ${outFile}`);
} else console.info(md);
