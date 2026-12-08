'use client';

import posthog from 'posthog-js';
import { publicEnv } from '@/lib/env';

/**
 * PostHog in the browser, set up as a plain event tracker: no autocapture, no
 * pageviews, no session recording, surveys, flags or other remote scripts. Requests
 * go through our own `/ingest` rewrite (first-party, so ad blockers don't drop them).
 * `$geoip_disable` because the proxy would make every user look like they're in our
 * server's region.
 * @param {Record<string, unknown>} superProps
 * @returns {import('./types').BrowserProvider}
 */
export function init(superProps) {
  posthog.init(/** @type {string} */ (publicEnv.NEXT_PUBLIC_POSTHOG_KEY), {
    api_host: `${window.location.origin}/ingest`,
    ui_host: `https://${publicEnv.NEXT_PUBLIC_POSTHOG_REGION}.posthog.com`,
    persistence: 'localStorage',
    person_profiles: 'identified_only',
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: false,
    capture_heatmaps: false,
    capture_dead_clicks: false,
    capture_performance: false,
    rageclick: false,
    disable_session_recording: true,
    disable_surveys: true,
    disable_product_tours: true,
    disable_conversations: true,
    disable_web_experiments: true,
    disable_external_dependency_loading: true,
    advanced_disable_flags: true,
  });
  posthog.register({ ...superProps, $geoip_disable: true });
  return {
    identify(userId, extra) {
      if (posthog.get_distinct_id() !== userId) posthog.identify(userId);
      posthog.register(extra);
    },
    track: (event, props) => void posthog.capture(event, props),
    reset: () => posthog.reset(),
  };
}
