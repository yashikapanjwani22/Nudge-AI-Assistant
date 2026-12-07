import Link from 'next/link';
import { buttonVariants } from '@/components/ui/button';

export const metadata = { title: 'Account deleted · Nudge', robots: { index: false } };

export default function AccountDeletedPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Your account is deleted</h1>
      <p className="text-muted-foreground text-sm">
        Your invoices, reminders, files and settings are gone, and Nudge no longer has access to your Gmail.
        Thanks for trying Nudge.
      </p>
      <Link href="/" className={buttonVariants({ variant: 'outline' })}>
        Back to the home page
      </Link>
    </main>
  );
}
