import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editDistancePct } from './edit-distance.js';

test('identical text, case and punctuation changes are 0%', () => {
  assert.equal(editDistancePct('Hi Acme, invoice 1042 is due.', 'hi acme invoice 1042 is due'), 0);
  assert.equal(editDistancePct('', ''), 0);
});

test('one word changed out of ten is 10%', () => {
  const original = 'one two three four five six seven eight nine ten';
  assert.equal(editDistancePct(original, original.replace('five', 'FIVE!').replace('six', 'sixty')), 10);
});

test('complete rewrite is 100%', () => {
  assert.equal(editDistancePct('alpha beta gamma', 'delta epsilon zeta'), 100);
  assert.equal(editDistancePct('alpha beta', ''), 100);
});

test('adding a sentence counts the added words against the longer text', () => {
  assert.equal(editDistancePct('a b c d e f', 'a b c d e f g h i j k l'), 50);
});
