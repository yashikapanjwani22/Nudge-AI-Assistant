import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

export const metadata = { title: 'Not found · Nudge' };

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-24 text-center">
      <p className="text-muted-foreground text-sm font-medium">404</p>
      <h1 className="text-2xl font-semibold tracking-tight">We couldn&apos;t find that page</h1>
      <p className="text-muted-foreground text-sm">
        It may have been deleted, or the link is wrong. Invoices are only visible to the account that added
        them.
      </p>
      <Link href="/dashboard" className={buttonVariants()}>
        Go to your dashboard
      </Link>
    </main>
  );
}
