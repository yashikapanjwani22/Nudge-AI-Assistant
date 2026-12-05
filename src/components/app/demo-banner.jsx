import { requireUser } from '@/server/auth';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';

/** Shown to anonymous demo visitors: everything they see is DEMO DATA. */
export async function DemoBanner() {
  const { profile } = await requireUser();
  if (!profile.is_demo) return null;
  return (
    <div className="border-b border-dashed bg-amber-500/10">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-3 px-4 py-2 text-sm sm:px-8">
        <p>
          <strong>Demo mode.</strong> You&apos;re exploring sample data. Nothing is emailed to anyone.
        </p>
        <GoogleSignInButton size="sm" variant="outline" className="ml-auto">
          Sign in with Google to use it for real
        </GoogleSignInButton>
      </div>
    </div>
  );
}
