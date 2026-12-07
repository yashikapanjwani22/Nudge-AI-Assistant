'use client';

import { publicEnv } from '@/lib/env';
import { APP_VERSION, cleanProps } from './shared';

/**
 * Browser-side Mixpanel. The SDK is loaded lazily (not in the first-load bundle) and
 * only when a token is configured. Requests go through our own `/mp` rewrite, so
 * ad blockers that block mixpanel.com don't silently drop events. `ip: false`: the
 * proxy would make every user look like they're in our server's region.
 */

/** @type {Promise<import('mixpanel-browser').OverridedMixpanel | null> | undefined} */
let ready;

function load() {
  const token = publicEnv.NEXT_PUBLIC_MIXPANEL_TOKEN;
  ready ??=
    token && typeof window !== 'undefined'
      ? import('mixpanel-browser')
          .then(({ default: mp }) => {
            mp.init(token, {
              api_host: `${window.location.origin}/mp`,
              persistence: 'localStorage',
              ip: false,
              track_pageview: false,
              autocapture: false,
            });
            mp.register({
              app_version: APP_VERSION,
              environment: publicEnv.NEXT_PUBLIC_APP_ENV,
              origin: 'web',
            });
            return mp;
          })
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
  void load().then((mp) => {
    if (!mp) return;
    if (mp.get_distinct_id() !== userId) mp.identify(userId);
    mp.register({ is_demo: isDemo });
  });
}

/**
 * @param {string} event
 * @param {Record<string, unknown>} [props]
 */
export function track(event, props = {}) {
  void load().then((mp) => mp?.track(event, cleanProps(props)));
}

/** On sign-out: forget the user so the next person on this device starts fresh. */
export function reset() {
  void load().then((mp) => mp?.reset());
}
