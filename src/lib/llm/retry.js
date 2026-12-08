/**
 * Retry and time-budget rules for LLM calls. Pure (no server-only imports) so they
 * can be unit-tested.
 *
 * Why (Stage 10, measured in the SYNTHETIC cohort run): one draft request hung for
 * 44 s with "fetch failed" despite a 15 s fetch timeout, so Save took 45 s; and a
 * Gemini 503 "high demand" made a PDF extraction fail outright, because only
 * timeouts were retried.
 */

/** An LLM failure. `retryable` means another provider (or a later try) may succeed. */
export class LlmError extends Error {
  /** @param {string} message @param {{ retryable?: boolean, status?: number | 'timeout' | 'quota' }} [opts] */
  constructor(message, { retryable = true, status } = {}) {
    super(message);
    this.name = 'LlmError';
    this.retryable = retryable;
    this.status = status;
  }
}

/** Below this much time left, another attempt can't realistically finish. */
export const MIN_ATTEMPT_MS = 3000;
/** Pause before retrying a provider that said it's busy (429 / 5xx). */
export const BUSY_RETRY_DELAY_MS = 1000;

/**
 * How long to wait before one more attempt on the same provider, or null to move on.
 * Transient failures (timeout, network error, rate limit, overloaded) are worth one
 * retry; anything else (bad request, bad output) won't improve by asking again.
 * @param {unknown} error
 * @returns {number | null}
 */
export function retryDelayMs(error) {
  if (!(error instanceof LlmError) || !error.retryable) return null;
  const { status } = error;
  if (status === 'timeout') return 0;
  if (status === 429 || (typeof status === 'number' && status >= 500)) return BUSY_RETRY_DELAY_MS;
  if (status === undefined && /request failed/.test(error.message)) return 0; // network error
  return null;
}

/**
 * Settles with `promise`, or rejects with a timeout LlmError after `ms`, whichever
 * comes first. A hard wall-clock bound: unlike a fetch AbortSignal, it also covers a
 * connection that hangs before the request is sent.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @param {string} label
 * @returns {Promise<T>}
 */
export function withDeadline(promise, ms, label) {
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new LlmError(`${label} request failed: timeout`, { status: 'timeout' })),
      ms,
    );
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}
