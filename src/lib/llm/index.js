import 'server-only';
import { after } from 'next/server';
import { serverEnv } from '@/lib/env';
import { createAdminClient } from '@/lib/supabase/admin';
import { geminiJson, groqJson } from './providers';
import { LlmError, MIN_ATTEMPT_MS, retryDelayMs, withDeadline } from './retry';

/**
 * Provider-agnostic JSON generation with fallback.
 *
 * Tries LLM_PROVIDER first, then the other provider (if its key is set). Each
 * provider's output is validated with zod plus an optional semantic `check`; any
 * failure (HTTP error, timeout, bad JSON, failed validation) moves on to the next
 * provider. Every attempt is logged to `llm_calls` after the response is sent.
 */

const PROVIDERS = { gemini: geminiJson, groq: groqJson };

/** @returns {Array<'gemini' | 'groq'>} */
function providerOrder() {
  const env = serverEnv();
  const primary = env.LLM_PROVIDER;
  const secondary = primary === 'gemini' ? 'groq' : 'gemini';
  const hasKey = { gemini: Boolean(env.GEMINI_API_KEY), groq: Boolean(env.GROQ_API_KEY) };
  return [primary, secondary].filter((p) => hasKey[p]);
}

/**
 * @template T
 * @param {object} opts
 * @param {'extract' | 'draft'} opts.kind
 * @param {string | null} opts.userId for the call log
 * @param {(provider: 'gemini' | 'groq') => Promise<import('./providers').JsonRequest>} opts.build request per provider (e.g. PDF for Gemini, text for Groq)
 * @param {import('zod').ZodType<T>} opts.schema
 * @param {(data: T) => string | null} [opts.check] returns a problem description, or null when fine
 * @param {number} [opts.budgetMs] hard limit for the whole call, retries included; the caller's fallback runs after it
 * @returns {Promise<{ data: T, provider: 'gemini' | 'groq', model: string, latencyMs: number }>}
 */
export async function generateJson({ kind, userId, build, schema, check, budgetMs = 20_000 }) {
  const order = providerOrder();
  if (!order.length) throw new LlmError('No LLM provider is configured', { retryable: false });
  if (userId) await assertUnderDailyLimit(userId);

  const deadline = Date.now() + budgetMs;
  /** @type {string[]} */
  const errors = [];
  // Each provider gets one more attempt after a transient failure (timeout, network,
  // 429, 5xx), then the next provider, all inside the time budget.
  const attempts = order.flatMap((p) => [
    { provider: p, retry: false },
    { provider: p, retry: true },
  ]);
  let retryDelay = /** @type {number | null} */ (null);
  for (const { provider, retry } of attempts) {
    if (retry && retryDelay === null) continue;
    if (retry && retryDelay) await new Promise((r) => setTimeout(r, retryDelay));
    const msLeft = deadline - Date.now();
    if (msLeft < MIN_ATTEMPT_MS) {
      errors.push(`${provider}: time budget used up`);
      break;
    }
    const started = performance.now();
    let model = provider === 'gemini' ? serverEnv().GEMINI_MODEL : serverEnv().GROQ_MODEL;
    try {
      const req = await build(provider);
      const timeoutMs = Math.min(req.timeoutMs, msLeft);
      const res = await withDeadline(PROVIDERS[provider]({ ...req, timeoutMs }), timeoutMs + 500, provider);
      model = res.model;
      const parsed = schema.safeParse(res.json);
      if (!parsed.success) throw new LlmError(`schema: ${parsed.error.issues[0]?.message ?? 'invalid'}`);
      const problem = check?.(parsed.data);
      if (problem) throw new LlmError(`check: ${problem}`);

      const latencyMs = Math.round(performance.now() - started);
      logCall({
        userId,
        kind,
        provider,
        model,
        latencyMs,
        success: true,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
      });
      return { data: parsed.data, provider, model, latencyMs };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const latencyMs = Math.round(performance.now() - started);
      logCall({ userId, kind, provider, model, latencyMs, success: false, error: message });
      errors.push(`${provider}: ${message}`);
      if (error instanceof LlmError && !error.retryable) break;
      retryDelay = retry ? null : retryDelayMs(error);
    }
  }
  throw new LlmError(`All LLM providers failed – ${errors.join(' | ')}`, { retryable: false });
}

/**
 * One user can't use up the shared free-tier quota: past the daily limit, callers fall
 * back (templates for drafts, typing it in for extraction). Counts every attempt.
 * @param {string} userId
 */
async function assertUnderDailyLimit(userId) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await createAdminClient()
    .from('llm_calls')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', since);
  if (error) return; // never block the user because the log is unavailable
  if ((count ?? 0) >= serverEnv().LLM_DAILY_LIMIT_PER_USER) {
    throw new LlmError('daily AI limit reached', { retryable: false, status: 'quota' });
  }
}

/** Writes one row to llm_calls once the response has been sent (never delays the user). */
function logCall(row) {
  const insert = () =>
    createAdminClient()
      .from('llm_calls')
      .insert({
        user_id: row.userId,
        kind: row.kind,
        provider: row.provider,
        model: row.model,
        latency_ms: row.latencyMs,
        input_tokens: row.inputTokens ?? null,
        output_tokens: row.outputTokens ?? null,
        success: row.success,
        error: row.error?.slice(0, 500) ?? null,
      })
      .then(({ error }) => error && console.error('[llm_calls]', error.message));
  try {
    after(insert);
  } catch {
    // Outside a request (scripts, tests): log inline.
    void insert();
  }
}

export { LlmError };
