'use client';

import { analyticsProvider, publicEnv } from '@/lib/env';
import { APP_VERSION, cleanProps } from './shared';

/**
 * Browser-side analytics. The provider's SDK (PostHog or Mixpanel, picked by env) is
 * loaded lazily, never in the first-load bundle, and only when it's configured.
 */

/** @type {Promise<import('./browser/types').BrowserProvider | null> | undefined} */
let ready;

const LOADERS = {
  posthog: () => import('./browser/posthog'),
  mixpanel: () => import('./browser/mixpanel'),
};

function load() {
  const name = typeof window === 'undefined' ? null : analyticsProvider();
  ready ??= name
    ? LOADERS[name]()
        .then(({ init }) =>
          init({ app_version: APP_VERSION, environment: publicEnv.NEXT_PUBLIC_APP_ENV, origin: 'web' }),
        )
        .catch(() => null)
    : Promise.resolve(null);
  return ready;
}

/**
 * Ties this browser to the signed-in user. Safe to call on every page.
 * @param {string} userId
 * @param {boolean} isDemo
 */
export function identify(userId, isDemo) {
  void load().then((p) => p?.identify(userId, { is_demo: isDemo }));
}

/**
 * @param {string} event
 * @param {Record<string, unknown>} [props]
 */
export function track(event, props = {}) {
  void load().then((p) => p?.track(event, cleanProps(props)));
}

/** On sign-out: forget the user so the next person on this device starts fresh. */
export function reset() {
  void load().then((p) => p?.reset());
}
