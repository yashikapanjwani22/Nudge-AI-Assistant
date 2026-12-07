import { Suspense } from 'react';
import Link from 'next/link';
import { PlusIcon } from 'lucide-react';
import { NavLinks } from '@/components/app/nav-links';
import { DemoBanner } from '@/components/app/demo-banner';
import { buttonVariants } from '@/components/ui/button';
import { Analytics, SignOutButton } from '@/components/app/analytics';
import { FeedbackButton } from '@/components/app/feedback-button';
import { requireUser } from '@/server/auth';

/**
 * Shell for the signed-in app. The header is static (prerendered); the only
 * per-user parts (demo banner, analytics identity) stream in behind their own Suspense boundary.
 */
export default function ShellLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-2 px-3 sm:gap-4 sm:px-8">
          <Link href="/dashboard" className="font-semibold tracking-tight">
            Nudge
          </Link>
          <NavLinks />
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            <FeedbackButton />
            <Link href="/invoices/new" className={buttonVariants({ size: 'sm' })}>
              <PlusIcon />
              <span className="sr-only sm:not-sr-only">Add invoice</span>
            </Link>
            <SignOutButton />
          </div>
        </div>
      </header>
      <Suspense fallback={null}>
        <DemoBanner />
        <Identity />
      </Suspense>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}

async function Identity() {
  const { profile } = await requireUser();
  return <Analytics userId={profile.id} isDemo={profile.is_demo} />;
}
