import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { publicEnv, serverEnv } from '@/lib/env';
import { formatMoney } from '@/lib/dates';
import { STEP_LABELS } from '@/lib/reminders/labels';

/**
 * Daily digest (Brevo): one email per user per local day when reminders wait for
 * their OK. `mark_digest_sent` is claimed BEFORE sending, so overlapping cron runs
 * can't send two digests; the cost is that a failed Brevo call skips that day.
 */

/** @param {{ to: string, toName?: string | null, subject: string, text: string, html: string }} email */
async function sendBrevo({ to, toName, subject, text, html }) {
  const env = serverEnv();
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      'api-key': /** @type {string} */ (env.BREVO_API_KEY),
      'Content-Type': 'application/json',
      accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { email: env.BREVO_SENDER_EMAIL, name: env.BREVO_SENDER_NAME },
      to: [{ email: to, ...(toName ? { name: toName } : {}) }],
      subject,
      textContent: text,
      htmlContent: html,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`Brevo ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

const escapeHtml = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/**
 * Pure: the digest content for one user (exported for tests).
 * @param {{ firstName: string | null, items: Array<{ invoiceId: string, invoiceNumber: string, clientName: string, amount: number, currency: string, step: number }>, appUrl: string }} input
 */
export function buildDigest({ firstName, items, appUrl }) {
  const n = items.length;
  const subject = `${n} payment reminder${n === 1 ? '' : 's'} ready for your OK`;
  const link = `${appUrl}/dashboard`;
  const lines = items.map(
    (i) =>
      `${STEP_LABELS[i.step]} for invoice ${i.invoiceNumber} · ${i.clientName} · ${formatMoney(i.amount, i.currency)}`,
  );
  const greeting = firstName ? `Hi ${firstName},` : 'Hi,';
  const text = `${greeting} these reminders are waiting for your OK:\n\n${lines.map((l) => `• ${l}`).join('\n')}\n\nReview them in one click: ${link}\n\nYou get this email only on days when something needs your OK.`;
  const html = `<p>${escapeHtml(greeting)} these reminders are waiting for your OK:</p><ul>${items
    .map(
      (i, k) =>
        `<li><a href="${escapeHtml(`${appUrl}/invoices/${i.invoiceId}`)}">${escapeHtml(lines[k])}</a></li>`,
    )
    .join(
      '',
    )}</ul><p><a href="${escapeHtml(link)}"><strong>Review them in one click →</strong></a></p><p style="color:#888;font-size:12px">You get this email only on days when something needs your OK.</p>`;
  return { subject, text, html };
}

/** @returns {Promise<{ digests: number, digestErrors: number, digestSkipped?: string }>} */
export async function sendDueDigests() {
  const env = serverEnv();
  if (!env.BREVO_API_KEY || !env.BREVO_SENDER_EMAIL)
    return { digests: 0, digestErrors: 0, digestSkipped: 'brevo not configured' };

  const admin = createAdminClient();
  const { data: due, error } = await admin.rpc('users_due_for_digest');
  if (error) throw new Error(`users_due_for_digest: ${error.message}`);

  let digests = 0;
  let digestErrors = 0;
  for (const { user_id: userId, local_date: localDate } of due ?? []) {
    try {
      const [{ data: user }, { data: profile }, { data: reminders }] = await Promise.all([
        admin.auth.admin.getUserById(userId),
        admin.from('profiles').select('full_name').eq('id', userId).single(),
        admin
          .from('reminders')
          .select('step, invoices!inner(id, invoice_number, amount, currency, source, clients(name))')
          .eq('user_id', userId)
          .neq('invoices.source', 'demo') // sample invoices never trigger a digest
          .eq('status', 'pending_approval')
          .order('scheduled_for')
          .limit(20),
      ]);
      const email = user?.user?.email;
      if (!email || !reminders?.length) continue;

      const { data: won } = await admin.rpc('mark_digest_sent', {
        p_user_id: userId,
        p_local_date: localDate,
      });
      if (!won) continue; // another run already sent today's digest

      const { subject, text, html } = buildDigest({
        firstName: profile?.full_name?.split(' ')[0] ?? null,
        appUrl: publicEnv.NEXT_PUBLIC_APP_URL,
        items: reminders.map((r) => ({
          invoiceId: r.invoices.id,
          invoiceNumber: r.invoices.invoice_number,
          clientName: r.invoices.clients?.name ?? '',
          amount: Number(r.invoices.amount),
          currency: r.invoices.currency,
          step: r.step,
        })),
      });
      await sendBrevo({ to: email, toName: profile?.full_name, subject, text, html });
      digests++;
    } catch (e) {
      digestErrors++;
      console.error('[digest]', userId, e instanceof Error ? e.message : e);
    }
  }
  return { digests, digestErrors };
}
