'use client';

import mp from 'mixpanel-browser';
import { publicEnv } from '@/lib/env';

/**
 * Mixpanel in the browser. Requests go through our own `/mp` rewrite (first-party, so
 * ad blockers don't drop them). `ip: false`: the proxy would make every user look
 * like they're in our server's region.
 * @param {Record<string, unknown>} superProps
 * @returns {import('./types').BrowserProvider}
 */
export function init(superProps) {
  mp.init(/** @type {string} */ (publicEnv.NEXT_PUBLIC_MIXPANEL_TOKEN), {
    api_host: `${window.location.origin}/mp`,
    persistence: 'localStorage',
    ip: false,
    track_pageview: false,
    autocapture: false,
  });
  mp.register(superProps);
  return {
    identify(userId, extra) {
      if (mp.get_distinct_id() !== userId) mp.identify(userId);
      mp.register(extra);
    },
    track: (event, props) => mp.track(event, props),
    reset: () => mp.reset(),
  };
}
