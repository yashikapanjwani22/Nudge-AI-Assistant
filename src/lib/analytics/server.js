import 'server-only';
import { after } from 'next/server';
import { analyticsProvider, publicEnv } from '@/lib/env';
import { APP_VERSION, cleanProps } from './shared';
import * as mixpanel from './providers/mixpanel';
import * as posthog from './providers/posthog';

/**
 * Server-side analytics. The provider (PostHog or Mixpanel) is picked by env
 * (`analyticsProvider()`); callers never know which. Calls are scheduled with
 * `after()`, so tracking never slows a response and never fails one: errors are
 * logged and dropped. A no-op when no provider is configured.
 */

/** @typedef {{ id: string, is_demo?: boolean, is_synthetic?: boolean }} Actor */

const PROVIDERS = { posthog, mixpanel };

/**
 * The analytics identity of a profile. Sample invoices count as demo; SYNTHETIC test
 * accounts (scripts/cohort) are tagged so reports can show or exclude them.
 * @param {{ id: string, is_demo?: boolean, is_synthetic?: boolean }} profile
 * @param {string} [source] invoice source, when the event is about one invoice
 * @returns {Actor}
 */
export const actorFor = (profile, source) => ({
  id: profile.id,
  is_demo: Boolean(profile.is_demo || source === 'demo'),
  is_synthetic: Boolean(profile.is_synthetic),
});

/** The configured provider module, or null. */
function provider() {
  const name = analyticsProvider();
  return name ? PROVIDERS[name] : null;
}

/**
 * Runs after the response when inside a request, otherwise (scripts, tests) right away.
 * @param {() => Promise<void>} task
 */
function later(task) {
  try {
    after(task);
  } catch {
    void task();
  }
}

/**
 * Tracks one event for a user.
 * @param {string} event
 * @param {Actor} actor
 * @param {Record<string, unknown>} [props]
 */
export function track(event, actor, props = {}) {
  const p = provider();
  if (!p) return;
  const time = Date.now();
  later(() =>
    p.capture({
      event,
      distinctId: actor.id,
      time,
      insertId: crypto.randomUUID(),
      properties: {
        ...cleanProps(props),
        app_version: APP_VERSION,
        environment: publicEnv.NEXT_PUBLIC_APP_ENV,
        is_demo: Boolean(actor.is_demo || props.is_demo),
        is_synthetic: Boolean(actor.is_synthetic),
        origin: 'server',
      },
    }),
  );
}

/**
 * Updates person properties: `set` overwrites, `setOnce` keeps the first value,
 * `add` increments numbers (Mixpanel only; PostHog derives counts from events).
 * @param {string} userId
 * @param {import('./providers/types').PersonOps} ops
 */
export function updatePerson(userId, { set, setOnce, add }) {
  const p = provider();
  if (!p) return;
  later(() =>
    p.setPerson(userId, {
      set: set && cleanProps(set),
      setOnce: setOnce && cleanProps(setOnce),
      add,
    }),
  );
}

/**
 * Deletes the user's analytics person (account deletion).
 * @param {string} userId
 */
export function deletePerson(userId) {
  const p = provider();
  if (p) later(() => p.deletePerson(userId));
}
