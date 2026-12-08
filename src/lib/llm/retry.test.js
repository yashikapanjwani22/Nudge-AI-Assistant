import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSY_RETRY_DELAY_MS, LlmError, retryDelayMs, withDeadline } from './retry.js';

test('transient failures get one more try; the rest move on', () => {
  assert.equal(retryDelayMs(new LlmError('gemini request failed: timeout', { status: 'timeout' })), 0);
  assert.equal(retryDelayMs(new LlmError('gemini request failed: fetch failed')), 0, 'network error');
  assert.equal(
    retryDelayMs(new LlmError('gemini HTTP 503: high demand', { status: 503 })),
    BUSY_RETRY_DELAY_MS,
  );
  assert.equal(retryDelayMs(new LlmError('gemini HTTP 429', { status: 429 })), BUSY_RETRY_DELAY_MS);

  assert.equal(retryDelayMs(new LlmError('gemini HTTP 400', { status: 400, retryable: false })), null);
  assert.equal(retryDelayMs(new LlmError('schema: invalid')), null, 'bad output will not improve');
  assert.equal(
    retryDelayMs(new LlmError('daily AI limit reached', { status: 'quota', retryable: false })),
    null,
  );
  assert.equal(retryDelayMs(new Error('boom')), null);
});

test('withDeadline passes results through', async () => {
  assert.equal(await withDeadline(Promise.resolve(42), 50, 'x'), 42);
  await assert.rejects(withDeadline(Promise.reject(new Error('own')), 50, 'x'), /own/);
});

test('withDeadline bounds a request that never settles (the 44 s hang)', async () => {
  const started = Date.now();
  const hang = new Promise(() => {});
  await assert.rejects(withDeadline(hang, 30, 'gemini'), (e) => {
    assert.ok(e instanceof LlmError);
    assert.equal(e.status, 'timeout');
    return true;
  });
  assert.ok(Date.now() - started < 1000);
});
