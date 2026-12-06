/**
 * Builds a plain-text RFC 5322 message for the Gmail API (`raw`, base64url).
 * Pure (no I/O) so it can be unit-tested. Header values are stripped of CR/LF,
 * which rules out header injection from user-edited subjects or names.
 */

const oneLine = (s) =>
  String(s ?? '')
    .replace(/[\r\n]+/g, ' ')
    .trim();

/** RFC 2047 encoded-word, only when the text isn't plain ASCII. */
export function encodeHeader(value) {
  const v = oneLine(value);
  return /^[\x20-\x7e]*$/.test(v) ? v : `=?UTF-8?B?${Buffer.from(v, 'utf8').toString('base64')}?=`;
}

/** `"Display Name" <addr>` with the name encoded when needed. */
export function formatAddress(email, name) {
  const addr = oneLine(email);
  if (!/^[^\s<>@",]+@[^\s<>@",]+$/.test(addr)) throw new Error('Invalid email address');
  const display = oneLine(name).replace(/"/g, "'");
  return display
    ? `${/^[\x20-\x7e]*$/.test(display) ? `"${display}"` : encodeHeader(display)} <${addr}>`
    : addr;
}

/**
 * @param {{ from: string, fromName?: string | null, to: string, toName?: string | null, subject: string, body: string }} msg
 * @returns {string} base64url-encoded message
 */
export function buildRawEmail({ from, fromName, to, toName, subject, body }) {
  const text = body.replace(/\r?\n/g, '\r\n');
  const encodedBody = Buffer.from(text, 'utf8')
    .toString('base64')
    .replace(/.{1,76}/g, '$&\r\n');
  const message = [
    `From: ${formatAddress(from, fromName)}`,
    `To: ${formatAddress(to, toName)}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodedBody,
  ].join('\r\n');
  return Buffer.from(message, 'utf8').toString('base64url');
}
