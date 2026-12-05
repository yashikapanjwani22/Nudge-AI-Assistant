import { Suspense } from 'react';
import Link from 'next/link';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { safeNextPath } from '@/lib/redirect';

export const metadata = { title: 'Sign in · Nudge' };

const ERRORS = {
  auth: 'Sign-in failed. Please try again.',
  missing_code: 'The sign-in link was incomplete. Please try again.',
  demo_unavailable: 'The demo isn\u2019t available right now. Sign in with Google to try Nudge.',
};

/** @param {{ searchParams: Promise<Record<string, string | undefined>> }} props */
async function LoginCard({ searchParams }) {
  const params = await searchParams;
  const error = params.error ? (ERRORS[params.error] ?? ERRORS.auth) : null;

  return (
    <div className="bg-card w-full max-w-sm space-y-6 rounded-xl border p-8 shadow-sm">
      <div className="space-y-1 text-center">
        <Link href="/" className="text-xl font-semibold">
          Nudge
        </Link>
        <p className="text-muted-foreground text-sm">Payment reminders you don&apos;t have to write.</p>
      </div>
      {error && <p className="bg-destructive/10 text-destructive rounded-md p-3 text-sm">{error}</p>}
      <GoogleSignInButton next={safeNextPath(params.next)} size="lg" className="w-full" />
      <p className="text-muted-foreground text-center text-xs">
        By continuing you agree to our{' '}
        <Link href="/terms" className="underline">
          Terms
        </Link>{' '}
        and{' '}
        <Link href="/privacy" className="underline">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

export default function LoginPage(props) {
  return (
    <main className="flex flex-1 items-center justify-center p-4">
      <Suspense>
        <LoginCard {...props} />
      </Suspense>
    </main>
  );
}
