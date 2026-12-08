import 'server-only';
import { planReminders } from '@/lib/reminders/schedule';
import { draftFromTemplate } from '@/lib/reminders/templates';
import { draftReminders } from '@/lib/llm/draft-reminders';
import { dateInTz, diffDays } from '@/lib/dates';
import { actorFor, track, updatePerson } from '@/lib/analytics/server';
import { amountUsdBucket, toUsd } from '@/lib/analytics/shared';
import { LOW_CONFIDENCE, extractInvoice } from '@/lib/llm/extract-invoice';
import { LlmError } from '@/lib/llm/retry';
import { OPEN_REMINDER_STATUSES } from '@/server/queries/invoices';

/**
 * @typedef {import('@supabase/supabase-js').SupabaseClient} SupabaseClient
 * @typedef {import('@/server/auth').Profile} Profile
 * @typedef {import('zod').infer<typeof import('@/lib/validation').invoiceSchema>} InvoiceInput
 */

/**
 * Creates (or reuses) the client, the invoice, and its reminder sequence.
 * Runs as the signed-in user, so RLS guarantees every row belongs to them.
 *
 * Supabase's REST API has no multi-statement transactions, so if the reminders
 * can't be written the invoice is deleted again (reminders cascade with it).
 *
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {InvoiceInput} input
 * @param {{ source: 'manual' | 'pdf' | 'demo', pdfPath?: string, extractionConfidence?: Record<string, number> }} meta
 * @returns {Promise<{ invoiceId: string, reminderCount: number, shiftedByDays: number }>}
 */
export async function createInvoiceWithReminders(supabase, profile, input, meta) {
  const { reminders, shiftedByDays } = planReminders({
    dueDate: input.dueDate,
    offsets: input.reminderOffsets,
    headsUp: input.headsUp,
    timeZone: profile.timezone,
  });
  const draftInput = {
    tone: profile.default_tone,
    invoice: input,
    client: { name: input.clientName },
    sender: {
      fullName: profile.full_name,
      businessName: profile.business_name,
      allowPauseMention: profile.allow_pause_mention,
      allowLateFeeMention: profile.allow_late_fee_mention,
    },
  };
  // Drafting (1–4 s with the LLM) runs while the client and invoice rows are written.
  // Demo invoices use the pre-written templates: instant, and no LLM quota spent.
  const draftsPromise =
    meta.source === 'demo'
      ? Promise.resolve({
          drafts: reminders.map((r) => ({
            step: r.step,
            ...draftFromTemplate({ ...draftInput, ...r }),
            aiGenerated: false,
          })),
          provider: null,
          latencyMs: null,
        })
      : draftReminders({ ...draftInput, steps: reminders }, profile.id);

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .upsert(
      { user_id: profile.id, name: input.clientName, email: input.clientEmail },
      { onConflict: 'user_id,email' },
    )
    .select('id')
    .single();
  if (clientError) throw new Error(`client upsert failed: ${clientError.message}`);

  const { data: invoice, error: invoiceError } = await supabase
    .from('invoices')
    .insert({
      user_id: profile.id,
      client_id: client.id,
      invoice_number: input.invoiceNumber,
      amount: input.amount,
      currency: input.currency,
      issue_date: input.issueDate ?? null,
      due_date: input.dueDate,
      payment_instructions: input.paymentInstructions ?? null,
      source: meta.source,
      pdf_path: meta.pdfPath ?? null,
      extraction_confidence: meta.extractionConfidence ?? null,
    })
    .select('id')
    .single();
  if (invoiceError) throw new Error(`invoice insert failed: ${invoiceError.message}`);

  const { drafts, provider, latencyMs } = await draftsPromise;
  const rows = reminders.map(({ step, scheduledFor }) => {
    const draft = /** @type {NonNullable<(typeof drafts)[number]>} */ (drafts.find((d) => d.step === step));
    return {
      invoice_id: invoice.id,
      user_id: profile.id,
      step,
      scheduled_for: scheduledFor,
      subject: draft.subject,
      body: draft.body,
      original_body: draft.body,
      tone: profile.default_tone,
      ai_generated: draft.aiGenerated,
    };
  });

  const { error: remindersError } = await supabase.from('reminders').insert(rows);
  if (remindersError) {
    await supabase.from('invoices').delete().eq('id', invoice.id);
    throw new Error(`reminder insert failed: ${remindersError.message}`);
  }

  trackInvoiceAdded(profile, input, meta.source, drafts, provider, latencyMs);
  return { invoiceId: invoice.id, reminderCount: rows.length, shiftedByDays };
}

/**
 * Analytics for a new invoice and its drafts. Sample invoices count as demo.
 * @param {Profile} profile
 * @param {InvoiceInput} input
 * @param {'manual' | 'pdf' | 'demo'} source
 * @param {{ step: number, aiGenerated: boolean }[]} drafts
 * @param {string | null} provider
 * @param {number | null} latencyMs
 */
function trackInvoiceAdded(profile, input, source, drafts, provider, latencyMs) {
  const actor = actorFor(profile, source);
  track('invoice_added', actor, {
    source,
    currency: input.currency,
    amount_usd_bucket: amountUsdBucket(toUsd(input.amount, input.currency)),
    days_until_due: diffDays(dateInTz(new Date(), profile.timezone), input.dueDate),
    reminder_offsets_customized:
      JSON.stringify(input.reminderOffsets) !== JSON.stringify(profile.reminder_offsets),
  });
  for (const d of drafts) {
    track('reminder_draft_generated', actor, {
      step: d.step,
      tone: profile.default_tone,
      provider: d.aiGenerated ? provider : 'template',
      latency_ms: d.aiGenerated ? latencyMs : null,
    });
  }
  if (!actor.is_demo) updatePerson(profile.id, { add: { invoices_count: 1 } });
}

/**
 * F7 – marks an unpaid invoice paid on `paidOn` (validated, not in the future). The
 * database trigger cancels every reminder not yet sent.
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {{ invoiceId: string, paidOn: string }} input
 * @returns {Promise<{ cancelled: number } | null>} null if the invoice was already closed
 */
export async function markInvoicePaid(supabase, profile, { invoiceId, paidOn }) {
  const { data: reminders } = await supabase.from('reminders').select('status').eq('invoice_id', invoiceId);
  const cancelled = (reminders ?? []).filter((r) => OPEN_REMINDER_STATUSES.includes(r.status)).length;
  const sentBefore = (reminders ?? []).filter((r) => r.status === 'sent').length;

  const { data, error } = await supabase
    .from('invoices')
    .update({ status: 'paid', paid_at: `${paidOn}T12:00:00Z` })
    .eq('id', invoiceId)
    .eq('status', 'unpaid')
    .select('amount, currency, due_date, issue_date, created_at, source');
  if (error) throw new Error(`mark paid failed: ${error.message}`);
  if (!data.length) return null;

  const [inv] = data;
  const actor = actorFor(profile, inv.source);
  const amountUsd = toUsd(Number(inv.amount), inv.currency);
  track('invoice_marked_paid', actor, {
    days_to_paid: diffDays(inv.issue_date ?? dateInTz(new Date(inv.created_at), profile.timezone), paidOn),
    days_late: Math.max(0, diffDays(inv.due_date, paidOn)),
    reminders_sent_before_paid: sentBefore,
    amount_usd_bucket: amountUsdBucket(amountUsd),
    amount_usd: amountUsd,
    nudge_helped: null,
    answer_only: false,
  });
  if (!actor.is_demo) {
    updatePerson(profile.id, {
      add: {
        paid_invoices_count: 1,
        ...(sentBefore > 0 && amountUsd ? { total_recovered_usd: amountUsd } : {}),
      },
    });
  }
  return { cancelled };
}

/**
 * "Did Nudge help you get paid?" – the answer feeds the outcome metric.
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {{ invoiceId: string, helped: boolean }} input
 */
export async function answerNudgeHelped(supabase, profile, { invoiceId, helped }) {
  const { data, error } = await supabase
    .from('invoices')
    .update({ nudge_helped: helped })
    .eq('id', invoiceId)
    .eq('status', 'paid')
    .select('source');
  if (error) throw new Error(`nudge_helped update failed: ${error.message}`);
  if (data.length) {
    track('invoice_marked_paid', actorFor(profile, data[0].source), {
      answer_only: true,
      nudge_helped: helped,
    });
  }
}

/**
 * @typedef {{ ok: true, values: Record<string, string>, confidence: Record<string, number> }
 *   | { ok: false, message: string }} ExtractResult
 */

/**
 * F4a – reads an invoice PDF already uploaded to the user's private folder (path
 * validated by the caller). Never throws: on any failure the user is told to type
 * the details in instead.
 * @param {SupabaseClient} supabase user-scoped client
 * @param {Profile} profile
 * @param {string} pdfPath
 * @returns {Promise<ExtractResult>}
 */
export async function extractStoredInvoice(supabase, profile, pdfPath) {
  // Downloaded with the user's own client, so storage RLS applies too.
  const { data: file, error } = await supabase.storage.from('invoices').download(pdfPath);
  if (error) {
    console.error('[extractStoredInvoice] download', error.message);
    return { ok: false, message: 'We couldn’t open that file. Please try again or type the details in.' };
  }

  const started = Date.now();
  /** @param {Record<string, unknown>} props */
  const report = (props) =>
    track('invoice_extracted', actorFor(profile), { latency_ms: Date.now() - started, ...props });
  try {
    const result = await extractInvoice(new Uint8Array(await file.arrayBuffer()), profile.id);
    if ('notInvoice' in result) {
      report({ success: false, reason: 'not_invoice' });
      return {
        ok: false,
        message: 'That doesn’t look like an invoice. You can type the details in instead.',
      };
    }
    report({
      success: true,
      provider: result.provider,
      fields_low_confidence_count: Object.values(result.confidence).filter((c) => c < LOW_CONFIDENCE).length,
    });
    return { ok: true, values: result.values, confidence: result.confidence };
  } catch (e) {
    const quota = e instanceof LlmError && e.status === 'quota';
    report({ success: false, reason: quota ? 'daily_limit' : 'error' });
    if (quota) {
      return {
        ok: false,
        message:
          'You’ve reached today’s limit for reading PDFs. Please type the details in (it takes 30 seconds).',
      };
    }
    console.error('[extractStoredInvoice]', e instanceof Error ? e.message : e);
    return { ok: false, message: 'We couldn’t read this PDF right now. Please type the details in.' };
  }
}
