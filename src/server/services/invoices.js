import 'server-only';
import { planReminders } from '@/lib/reminders/schedule';
import { draftFromTemplate } from '@/lib/reminders/templates';
import { draftReminders } from '@/lib/llm/draft-reminders';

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
      ? Promise.resolve(
          reminders.map((r) => ({
            step: r.step,
            ...draftFromTemplate({ ...draftInput, ...r }),
            aiGenerated: false,
          })),
        )
      : draftReminders({ ...draftInput, steps: reminders }, profile.id).then((r) => r.drafts);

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

  const drafts = await draftsPromise;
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

  return { invoiceId: invoice.id, reminderCount: rows.length, shiftedByDays };
}
