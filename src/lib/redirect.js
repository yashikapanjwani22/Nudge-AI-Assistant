/**
 * Restricts post-login redirects to same-origin paths (prevents open redirects).
 * @param {string | null | undefined} next
 * @param {string} [fallback]
 */
export function safeNextPath(next, fallback = '/dashboard') {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
