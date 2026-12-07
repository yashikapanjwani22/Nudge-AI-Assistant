import { test } from 'node:test';
import assert from 'node:assert/strict';
import { amountUsdBucket, cleanProps, toUsd } from './shared.js';
import { CURRENCIES } from '../validation.js';

test('every supported currency converts to USD', () => {
  for (const c of CURRENCIES) assert.equal(typeof toUsd(100, c), 'number', c);
  assert.equal(toUsd(100, 'XXX'), null);
  assert.equal(toUsd(1800, 'USD'), 1800);
  assert.equal(toUsd(24500, 'INR'), 294);
});

test('amounts are bucketed at the plan boundaries', () => {
  assert.equal(amountUsdBucket(99), '<100');
  assert.equal(amountUsdBucket(100), '100-500');
  assert.equal(amountUsdBucket(499), '100-500');
  assert.equal(amountUsdBucket(500), '500-2k');
  assert.equal(amountUsdBucket(1999), '500-2k');
  assert.equal(amountUsdBucket(2000), '2k+');
  assert.equal(amountUsdBucket(null), null);
});

test('personal data and undefined values never leave', () => {
  assert.deepEqual(
    cleanProps({
      step: 1,
      amount: 1800,
      amount_usd: 1800,
      amount_usd_bucket: '500-2k',
      client_email: 'a@b.test',
      client_name: 'Acme',
      full_name: 'Yash',
      invoice_number: 'INV-1',
      subject: 's',
      body: 'b',
      payment_instructions: 'acct',
      refresh_token: 't',
      provider: undefined,
      edited: false,
    }),
    { step: 1, amount_usd: 1800, amount_usd_bucket: '500-2k', edited: false },
  );
});
