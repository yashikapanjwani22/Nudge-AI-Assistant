import { Suspense } from 'react';
import Link from 'next/link';
import { PlusIcon } from 'lucide-react';
import { NavLinks } from '@/components/app/nav-links';
import { DemoBanner } from '@/components/app/demo-banner';
import { buttonVariants } from '@/components/ui/button';

/**
 * Shell for the signed-in app. The header is static (prerendered); the only
 * per-user part, the demo banner, streams in behind its own Suspense boundary.
 */
export default function ShellLayout({ children }) {
  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4 sm:px-8">
          <Link href="/dashboard" className="font-semibold tracking-tight">
            Nudge
          </Link>
          <NavLinks />
          <div className="ml-auto flex items-center gap-2">
            <Link href="/invoices/new" className={buttonVariants({ size: 'sm' })}>
              <PlusIcon />
              Add invoice
            </Link>
            <form action="/auth/sign-out" method="post">
              <button className="text-muted-foreground hover:text-foreground px-2 text-sm">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <Suspense fallback={null}>
        <DemoBanner />
      </Suspense>
      <main className="mx-auto w-full max-w-5xl flex-1 p-4 sm:p-8">{children}</main>
    </div>
  );
}
