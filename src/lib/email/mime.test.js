import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRawEmail, encodeHeader, formatAddress } from './mime.js';

const decode = (raw) => Buffer.from(raw, 'base64url').toString('utf8');

test('ASCII headers stay readable; non-ASCII is RFC 2047 encoded', () => {
  assert.equal(encodeHeader('Invoice 1042'), 'Invoice 1042');
  assert.equal(
    encodeHeader('Rechnung – fällig'),
    `=?UTF-8?B?${Buffer.from('Rechnung – fällig').toString('base64')}?=`,
  );
});

test('header injection via CR/LF is neutralised', () => {
  const raw = decode(
    buildRawEmail({
      from: 'me@gmail.com',
      to: 'client@example.com',
      subject: 'Hi\r\nBcc: victim@example.com',
      body: 'x',
    }),
  );
  const headers = raw.split('\r\n\r\n')[0].split('\r\n');
  assert.ok(!headers.some((h) => h.startsWith('Bcc:')));
  assert.ok(headers.includes('Subject: Hi Bcc: victim@example.com'));
});

test('addresses are validated and display names quoted', () => {
  assert.equal(formatAddress('a@b.co', 'Maya Rao'), '"Maya Rao" <a@b.co>');
  assert.equal(formatAddress('a@b.co'), 'a@b.co');
  assert.throws(() => formatAddress('a@b.co>, evil@x.com'));
});

test('body round-trips as base64 UTF-8 plain text with CRLF', () => {
  const raw = decode(
    buildRawEmail({
      from: 'me@gmail.com',
      fromName: 'Ünal',
      to: 'c@x.com',
      subject: 's',
      body: 'Line 1\nPay ₹47,200.00',
    }),
  );
  const [head, body] = raw.split('\r\n\r\n');
  assert.match(head, /Content-Type: text\/plain; charset="UTF-8"/);
  assert.match(head, /^From: =\?UTF-8\?B\?/);
  assert.equal(Buffer.from(body.replace(/\r\n/g, ''), 'base64').toString('utf8'), 'Line 1\r\nPay ₹47,200.00');
});
