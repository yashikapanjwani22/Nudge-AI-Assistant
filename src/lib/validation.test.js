import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteAccountSchema, feedbackSchema } from './validation.js';

test('feedbackSchema: rating 1–5, blank text dropped, bad page falls back to /', () => {
  assert.deepEqual(feedbackSchema.parse({ rating: '4', text: '  ', page: '/dashboard' }), {
    rating: 4,
    text: undefined,
    page: '/dashboard',
  });
  assert.equal(feedbackSchema.parse({ rating: 5, page: 'https://evil.test' }).page, '/');
  assert.equal(feedbackSchema.safeParse({ rating: 0 }).success, false);
  assert.equal(feedbackSchema.safeParse({ rating: 6 }).success, false);
  assert.equal(feedbackSchema.safeParse({ rating: 3, text: 'x'.repeat(2001) }).success, false);
});

test('deleteAccountSchema: only the exact word DELETE confirms', () => {
  assert.equal(deleteAccountSchema.safeParse({ confirm: 'DELETE' }).success, true);
  for (const confirm of ['delete', 'DELETE ', '', undefined]) {
    assert.equal(deleteAccountSchema.safeParse({ confirm }).success, false);
  }
});
