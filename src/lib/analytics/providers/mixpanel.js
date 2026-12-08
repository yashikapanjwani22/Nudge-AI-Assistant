import 'server-only';
import { publicEnv, serverEnv } from '@/lib/env';

/**
 * Mixpanel over its HTTP ingestion API (no SDK: one fetch, works in any runtime).
 * `ip=0` stops Mixpanel geolocating our server's IP (it isn't the user's location).
 * @typedef {import('./types').ServerEvent} ServerEvent
 * @typedef {import('./types').PersonOps} PersonOps
 */

const TIMEOUT_MS = 5000;

/** @param {'track' | 'engage'} endpoint @param {object[]} payload */
async function send(endpoint, payload) {
  const host = serverEnv().MIXPANEL_API_HOST;
  try {
    const res = await fetch(`${host}/${endpoint}?ip=0&verbose=1`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body = await res.json().catch(() => null);
    if (!res.ok || body?.status !== 1)
      console.error(`[analytics:mixpanel] ${endpoint}`, res.status, body?.error);
  } catch (e) {
    console.error(`[analytics:mixpanel] ${endpoint}`, e instanceof Error ? e.message : e);
  }
}

const token = () => serverEnv().MIXPANEL_TOKEN ?? publicEnv.NEXT_PUBLIC_MIXPANEL_TOKEN;

/** @param {ServerEvent} e */
export function capture({ event, distinctId, properties, time, insertId }) {
  return send('track', [
    {
      event,
      properties: { ...properties, token: token(), distinct_id: distinctId, time, $insert_id: insertId },
    },
  ]);
}

/** @param {string} distinctId @param {PersonOps} ops */
export function setPerson(distinctId, { set, setOnce, add }) {
  const base = { $token: token(), $distinct_id: distinctId, $ip: '0' };
  const payload = [
    set && { ...base, $set: set },
    setOnce && { ...base, $set_once: setOnce },
    add && { ...base, $add: add },
  ].filter(Boolean);
  return payload.length ? send('engage', /** @type {object[]} */ (payload)) : Promise.resolve();
}

/** @param {string} distinctId */
export function deletePerson(distinctId) {
  return send('engage', [{ $token: token(), $distinct_id: distinctId, $delete: '', $ignore_alias: true }]);
}
