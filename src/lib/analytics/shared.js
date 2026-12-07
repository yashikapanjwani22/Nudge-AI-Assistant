/**
 * Analytics helpers shared by the browser and the server. No PII ever leaves through
 * here: amounts are bucketed, and only ids, enums, counts and booleans are sent.
 */

export const APP_VERSION = '0.1.0';

/**
 * Approximate USD value of 1 unit of each supported currency (static, late 2026).
 * Only used for bucketing and the North Star sum, so being a few % off is fine.
 * @type {Record<string, number>}
 */
const USD_PER_UNIT = {
  USD: 1,
  EUR: 1.08,
  GBP: 1.27,
  INR: 0.012,
  CAD: 0.73,
  AUD: 0.66,
  NZD: 0.6,
  SGD: 0.75,
  AED: 0.272,
  CHF: 1.13,
  JPY: 0.0067,
  ZAR: 0.055,
  BRL: 0.18,
  MXN: 0.055,
  SEK: 0.095,
  NOK: 0.093,
  DKK: 0.145,
  PLN: 0.25,
};

/**
 * @param {number} amount
 * @param {string} currency
 * @returns {number | null} whole US dollars, or null for an unknown currency
 */
export function toUsd(amount, currency) {
  const rate = USD_PER_UNIT[currency];
  return rate === undefined || !Number.isFinite(amount) ? null : Math.round(amount * rate);
}

/**
 * @param {number | null} usd
 * @returns {'<100' | '100-500' | '500-2k' | '2k+' | null}
 */
export function amountUsdBucket(usd) {
  if (usd === null) return null;
  if (usd < 100) return '<100';
  if (usd < 500) return '100-500';
  if (usd < 2000) return '500-2k';
  return '2k+';
}

/** Property names that must never be sent (defence in depth against a careless caller). */
const FORBIDDEN = /email|name|invoice_number|subject|body|amount$|payment_instructions|token/i;

/**
 * Drops undefined values and any property that could carry personal data.
 * @param {Record<string, unknown>} props
 * @returns {Record<string, unknown>}
 */
export function cleanProps(props) {
  /** @type {Record<string, unknown>} */
  const out = {};
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || FORBIDDEN.test(k)) continue;
    out[k] = v;
  }
  return out;
}
