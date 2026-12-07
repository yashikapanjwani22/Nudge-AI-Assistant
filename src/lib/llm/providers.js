import 'server-only';
import { serverEnv } from '@/lib/env';

/**
 * Thin REST clients for the two LLM providers (no SDKs: smaller bundle, nothing to
 * keep in sync). Both return parsed JSON plus usage so the caller can log the call.
 *
 * @typedef {{ text: string } | { pdfBase64: string }} Part
 * @typedef {{ system: string, parts: Part[], jsonSchema: object, timeoutMs: number, maxOutputTokens: number, temperature?: number }} JsonRequest
 * @typedef {{ json: unknown, model: string, inputTokens?: number, outputTokens?: number }} JsonResponse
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

/** Network failure or our own timeout (status 'timeout': worth one retry on the same provider). */
function requestError(provider, e) {
  const timedOut = e?.name === 'TimeoutError';
  return new LlmError(
    `${provider} request failed: ${timedOut ? 'timeout' : e?.message}`,
    timedOut ? { status: 'timeout' } : {},
  );
}

/** @param {Response} res @param {string} provider */
async function httpError(res, provider) {
  const detail = (await res.text().catch(() => '')).slice(0, 300);
  const retryable = res.status === 429 || res.status >= 500;
  return new LlmError(`${provider} HTTP ${res.status}: ${detail}`, { retryable, status: res.status });
}

/** @param {string | undefined} text @param {string} provider */
function parseJson(text, provider) {
  if (!text) throw new LlmError(`${provider} returned no content`);
  try {
    // Tolerate a ```json fence, which some models add even in JSON mode.
    return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } catch {
    throw new LlmError(`${provider} returned invalid JSON`);
  }
}

/**
 * Gemini. Reads PDFs natively (inline base64), so extraction needs no OCR step.
 * @param {JsonRequest} req
 * @returns {Promise<JsonResponse>}
 */
export async function geminiJson({
  system,
  parts,
  jsonSchema,
  timeoutMs,
  maxOutputTokens,
  temperature = 0.4,
}) {
  const { GEMINI_API_KEY: key, GEMINI_MODEL: model } = serverEnv();
  if (!key) throw new LlmError('GEMINI_API_KEY is not set', { retryable: true });

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [
          {
            role: 'user',
            parts: parts.map((p) =>
              'pdfBase64' in p
                ? { inline_data: { mime_type: 'application/pdf', data: p.pdfBase64 } }
                : { text: p.text },
            ),
          },
        ],
        generationConfig: {
          temperature,
          maxOutputTokens, // bounds a runaway generation (seen as occasional 60s+ hangs)
          responseMimeType: 'application/json',
          responseJsonSchema: jsonSchema,
          // Short, structured tasks: deep reasoning adds latency, not quality.
          thinkingConfig: { thinkingLevel: 'minimal' },
        },
      }),
    },
  ).catch((e) => {
    throw requestError('gemini', e);
  });
  if (!res.ok) throw await httpError(res, 'gemini');

  const data = await res.json();
  const candidate = data.candidates?.[0];
  if (candidate?.finishReason && !['STOP', 'MAX_TOKENS'].includes(candidate.finishReason)) {
    throw new LlmError(`gemini stopped: ${candidate.finishReason}`);
  }
  return {
    json: parseJson(candidate?.content?.parts?.map((p) => p.text ?? '').join(''), 'gemini'),
    model,
    inputTokens: data.usageMetadata?.promptTokenCount,
    outputTokens: data.usageMetadata?.candidatesTokenCount,
  };
}

/**
 * Groq (OpenAI-compatible). Text only, so PDFs must be converted to text first.
 * JSON mode guarantees valid JSON; the schema is enforced by zod afterwards.
 * @param {JsonRequest} req
 * @returns {Promise<JsonResponse>}
 */
export async function groqJson({ system, parts, jsonSchema, timeoutMs, maxOutputTokens, temperature = 0.4 }) {
  const { GROQ_API_KEY: key, GROQ_MODEL: model } = serverEnv();
  if (!key) throw new LlmError('GROQ_API_KEY is not set', { retryable: true });
  if (parts.some((p) => 'pdfBase64' in p)) throw new LlmError('groq cannot read PDFs; pass extracted text');

  const user = parts.map((p) => /** @type {{ text: string }} */ (p).text).join('\n\n');
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify({
      model,
      temperature,
      max_tokens: maxOutputTokens,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content: `${system}\n\nRespond with JSON matching this JSON Schema:\n${JSON.stringify(jsonSchema)}`,
        },
        { role: 'user', content: user },
      ],
    }),
  }).catch((e) => {
    throw requestError('groq', e);
  });
  if (!res.ok) throw await httpError(res, 'groq');

  const data = await res.json();
  return {
    json: parseJson(data.choices?.[0]?.message?.content, 'groq'),
    model,
    inputTokens: data.usage?.prompt_tokens,
    outputTokens: data.usage?.completion_tokens,
  };
}
