'use client';

import { useEffect, useRef } from 'react';
import { LogOutIcon } from 'lucide-react';
import { identify, reset, track } from '@/lib/analytics/client';

/**
 * Identifies the signed-in user, and optionally tracks one event when mounted.
 * Rendered inside server components that already have the profile.
 * @param {{ userId: string, isDemo: boolean, event?: string }} props
 */
export function Analytics({ userId, isDemo, event }) {
  // One event per mount: development (Strict Mode) runs effects twice, which double-counted.
  const tracked = useRef(/** @type {string | null} */ (null));
  useEffect(() => {
    identify(userId, isDemo);
    const key = `${userId}:${event}`;
    if (event && tracked.current !== key) {
      tracked.current = key;
      track(event);
    }
  }, [userId, isDemo, event]);
  return null;
}

/** Plain-form sign-out that also clears the analytics identity. */
export function SignOutButton() {
  return (
    <form action="/auth/sign-out" method="post" onSubmit={() => reset()}>
      <button className="text-muted-foreground hover:text-foreground flex items-center px-2 text-sm whitespace-nowrap">
        <LogOutIcon className="size-4 sm:hidden" aria-hidden />
        <span className="sr-only sm:not-sr-only">Sign out</span>
      </button>
    </form>
  );
}
