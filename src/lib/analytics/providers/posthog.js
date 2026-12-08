import 'server-only';
import { publicEnv, serverEnv } from '@/lib/env';

/**
 * PostHog over its capture API (POST /batch/, no SDK). `$geoip_disable` stops PostHog
 * geolocating our server's IP (it isn't the user's location).
 *
 * PostHog has no "increment a person property" operation (Mixpanel's $add), so
 * counters such as invoices_count are left to insights over the events instead.
 * @typedef {import('./types').ServerEvent} ServerEvent
 * @typedef {import('./types').PersonOps} PersonOps
 */

const TIMEOUT_MS = 5000;
const region = () => publicEnv.NEXT_PUBLIC_POSTHOG_REGION;
export const ingestHost = () => `https://${region()}.i.posthog.com`;
const appHost = () => `https://${region()}.posthog.com`;

/** @param {object[]} batch */
async function send(batch) {
  try {
    const res = await fetch(`${ingestHost()}/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: publicEnv.NEXT_PUBLIC_POSTHOG_KEY, batch }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) console.error('[analytics:posthog] batch', res.status, (await res.text()).slice(0, 200));
  } catch (e) {
    console.error('[analytics:posthog] batch', e instanceof Error ? e.message : e);
  }
}

/** @param {ServerEvent} e */
export function capture({ event, distinctId, properties, time, insertId }) {
  return send([
    {
      event,
      distinct_id: distinctId,
      timestamp: new Date(time).toISOString(),
      uuid: insertId,
      properties: { ...properties, $geoip_disable: true },
    },
  ]);
}

/** @param {string} distinctId @param {PersonOps} ops `add` is ignored (see above) */
export function setPerson(distinctId, { set, setOnce }) {
  if (!set && !setOnce) return Promise.resolve();
  return send([
    {
      event: '$set',
      distinct_id: distinctId,
      timestamp: new Date().toISOString(),
      properties: { $geoip_disable: true, ...(set && { $set: set }), ...(setOnce && { $set_once: setOnce }) },
    },
  ]);
}

/**
 * Deleting a person needs PostHog's private API (a personal API key), unlike capture.
 * Without POSTHOG_PERSONAL_API_KEY + POSTHOG_PROJECT_ID this logs and does nothing.
 * @param {string} distinctId
 */
export async function deletePerson(distinctId) {
  const { POSTHOG_PERSONAL_API_KEY: key, POSTHOG_PROJECT_ID: projectId } = serverEnv();
  if (!key || !projectId) {
    console.error(
      '[analytics:posthog] person not deleted: POSTHOG_PERSONAL_API_KEY / POSTHOG_PROJECT_ID not set',
    );
    return;
  }
  try {
    const res = await fetch(`${appHost()}/api/projects/${projectId}/persons/bulk_delete/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ distinct_ids: [distinctId], delete_events: true }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok)
      console.error('[analytics:posthog] delete person', res.status, (await res.text()).slice(0, 200));
  } catch (e) {
    console.error('[analytics:posthog] delete person', e instanceof Error ? e.message : e);
  }
}
