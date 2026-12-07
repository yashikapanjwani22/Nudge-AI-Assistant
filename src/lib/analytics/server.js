import 'server-only';
import { after } from 'next/server';
import { publicEnv, serverEnv } from '@/lib/env';
import { APP_VERSION, cleanProps } from './shared';

/**
 * Server-side Mixpanel, over its HTTP ingestion API (no SDK: one fetch, works in any
 * runtime). Calls are scheduled with `after()`, so tracking never slows a response
 * and never fails one: errors are logged and dropped. A no-op without MIXPANEL_TOKEN.
 *
 * `ip=0` stops Mixpanel geolocating our server's IP (it isn't the user's location).
 */

/** @typedef {{ id: string, is_demo?: boolean }} Actor */

const TIMEOUT_MS = 5000;

/**
 * @param {'track' | 'engage'} endpoint
 * @param {object[]} payload
 */
async function send(endpoint, payload) {
  const { MIXPANEL_TOKEN: token, MIXPANEL_API_HOST: host } = serverEnv();
  if (!token) return;
  try {
    const res = await fetch(`${host}/${endpoint}?ip=0&verbose=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.status !== 1) console.error(`[analytics] ${endpoint}`, res.status, body?.error);
  } catch (e) {
    console.error(`[analytics] ${endpoint}`, e instanceof Error ? e.message : e);
  }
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
  const token = serverEnv().MIXPANEL_TOKEN;
  if (!token) return;
  const time = Date.now();
  later(() =>
    send('track', [
      {
        event,
        properties: {
          ...cleanProps(props),
          token,
          distinct_id: actor.id,
          time,
          $insert_id: crypto.randomUUID().replaceAll('-', ''),
          app_version: APP_VERSION,
          environment: publicEnv.NEXT_PUBLIC_APP_ENV,
          is_demo: Boolean(actor.is_demo || props.is_demo),
          origin: 'server',
        },
      },
    ]),
  );
}

/**
 * Updates people properties: `set` overwrites, `add` increments numbers.
 * @param {string} userId
 * @param {{ set?: Record<string, unknown>, setOnce?: Record<string, unknown>, add?: Record<string, number> }} ops
 */
export function updatePerson(userId, { set, setOnce, add }) {
  const token = serverEnv().MIXPANEL_TOKEN;
  if (!token) return;
  const base = { $token: token, $distinct_id: userId, $ip: '0' };
  const payload = [
    set && { ...base, $set: cleanProps(set) },
    setOnce && { ...base, $set_once: cleanProps(setOnce) },
    add && { ...base, $add: add },
  ].filter(Boolean);
  if (payload.length) later(() => send('engage', /** @type {object[]} */ (payload)));
}

/**
 * Deletes the user's people profile (account deletion).
 * @param {string} userId
 */
export function deletePerson(userId) {
  const token = serverEnv().MIXPANEL_TOKEN;
  if (!token) return;
  later(() => send('engage', [{ $token: token, $distinct_id: userId, $delete: '', $ignore_alias: true }]));
}
