import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

/** Header for public pages (landing, privacy, terms). Static, no per-user data. */
export function SiteHeader() {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center gap-4 px-4 sm:px-8">
        <Link href="/" className="font-semibold tracking-tight">
          Nudge
        </Link>
        <Link
          href="/login"
          className={buttonVariants({ size: 'sm', variant: 'ghost', className: 'ml-auto' })}
        >
          Sign in
        </Link>
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="text-muted-foreground border-t text-sm">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 sm:px-8">
        <p>Nudge never touches your money. Free while in beta.</p>
        <nav className="flex gap-4 sm:ml-auto" aria-label="Legal">
          <Link href="/privacy" className="hover:text-foreground">
            Privacy
          </Link>
          <Link href="/terms" className="hover:text-foreground">
            Terms
          </Link>
        </nav>
      </div>
    </footer>
  );
}
