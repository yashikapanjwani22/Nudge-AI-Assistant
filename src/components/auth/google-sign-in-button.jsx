'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { createClient } from '@/lib/supabase/client';

/**
 * Starts Supabase Google OAuth. Only basic profile scopes are requested here.
 * Gmail send permission is a separate, optional step in Settings.
 * @param {{ next?: string, children?: React.ReactNode, size?: 'default'|'lg', variant?: string, className?: string }} props
 */
export function GoogleSignInButton({ next = '/dashboard', children = 'Sign in with Google', ...props }) {
  const [pending, setPending] = useState(false);

  async function signIn() {
    setPending(true);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo },
    });
    if (error) setPending(false);
  }

  return (
    <Button onClick={signIn} disabled={pending} {...props}>
      {pending ? 'Redirecting…' : children}
    </Button>
  );
}
