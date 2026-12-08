/**
 * What each browser analytics provider (./posthog.js, ./mixpanel.js) returns from init().
 * @typedef {{
 *   identify: (userId: string, extra: Record<string, unknown>) => void,
 *   track: (event: string, props: Record<string, unknown>) => void,
 *   reset: () => void,
 * }} BrowserProvider
 */
export {};
