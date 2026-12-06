import 'server-only';
import { createCipheriv, createDecipheriv, randomBytes, timingSafeEqual } from 'node:crypto';
import { requireEnv } from '@/lib/env';

/**
 * AES-256-GCM for secrets at rest (Gmail refresh tokens).
 * Format: base64( iv[12] | authTag[16] | ciphertext ). Key: TOKEN_ENCRYPTION_KEY (32 bytes, base64).
 */

const key = () =>
  Buffer.from(requireEnv('Token encryption', ['TOKEN_ENCRYPTION_KEY']).TOKEN_ENCRYPTION_KEY, 'base64');

/** @param {string} plaintext */
export function encryptSecret(plaintext) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

/** Throws if the value was tampered with or encrypted under another key. @param {string} encoded */
export function decryptSecret(encoded) {
  const buf = Buffer.from(encoded, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key(), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString('utf8');
}

/** Constant-time string comparison (for shared secrets such as CRON_SECRET). */
export function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}
