/**
 * Date helpers. Calendar dates are ISO strings ('YYYY-MM-DD') and are treated as
 * timezone-free; instants are Date objects. Pure and dependency-free (no `@/` imports),
 * so they run in Node's test runner as-is.
 */

const MS_PER_DAY = 86_400_000;

/** @param {string} tz */
export function isValidTimeZone(tz) {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Calendar date of an instant in a timezone.
 * @param {Date} instant
 * @param {string} timeZone
 * @returns {string} YYYY-MM-DD
 */
export function dateInTz(instant, timeZone) {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}

/** @param {string} isoDate @param {number} days */
export function addDays(isoDate, days) {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (positive if `to` is later). */
export function diffDays(from, to) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);
}

/** Offset of `timeZone` from UTC at `instantMs`, in ms (local − UTC). */
function tzOffsetMs(instantMs, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(instantMs);
  const v = Object.fromEntries(parts.map((p) => [p.type, Number(p.value)]));
  const asUtc = Date.UTC(v.year, v.month - 1, v.day, v.hour, v.minute, v.second);
  return asUtc - Math.floor(instantMs / 1000) * 1000;
}

/**
 * The instant at which the wall clock in `timeZone` reads `hour`:00 on `isoDate`.
 * Handles DST by re-checking the offset at the resolved instant.
 * @param {string} isoDate
 * @param {number} hour 0–23
 * @param {string} timeZone
 */
export function zonedTime(isoDate, hour, timeZone) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const wall = Date.UTC(y, m - 1, d, hour);
  const first = wall - tzOffsetMs(wall, timeZone);
  const second = wall - tzOffsetMs(first, timeZone);
  return new Date(second);
}

/**
 * "Nov 20" (or "Nov 20, 2027" when not in `referenceYear`).
 * @param {string} isoDate
 * @param {number} [referenceYear]
 */
export function formatDate(isoDate, referenceYear = new Date().getUTCFullYear()) {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return new Intl.DateTimeFormat('en', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    ...(date.getUTCFullYear() !== referenceYear && { year: 'numeric' }),
  }).format(date);
}

/** "20 November 2026" – unambiguous across locales, used in emails. */
export function formatLongDate(isoDate) {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** @param {number | string} amount @param {string} currency */
export function formatMoney(amount, currency) {
  return new Intl.NumberFormat('en', { style: 'currency', currency, maximumFractionDigits: 2 }).format(
    Number(amount),
  );
}
