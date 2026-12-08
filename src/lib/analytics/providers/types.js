/**
 * Shared shapes for the server-side analytics providers (./mixpanel.js, ./posthog.js).
 * Each provider exports: capture(ServerEvent), setPerson(distinctId, PersonOps),
 * deletePerson(distinctId), all returning promises that never reject.
 *
 * @typedef {{ event: string, distinctId: string, properties: Record<string, unknown>, time: number, insertId: string }} ServerEvent
 * @typedef {{ set?: Record<string, unknown>, setOnce?: Record<string, unknown>, add?: Record<string, number> }} PersonOps
 */
export {};
