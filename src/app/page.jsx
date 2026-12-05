import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { Button } from '@/components/ui/button';

// Stage 4 landing: both CTAs work. The research-driven landing page ships in Stage 8 (see docs/copy-deck.md).
export default function LandingPage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
        Stop putting off the &ldquo;just checking in&rdquo; email.
      </h1>
      <p className="text-muted-foreground text-lg">
        Nudge writes and schedules your payment reminders. Friendly, then firm, never awkward.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        {/* POST, so link previews and crawlers can't create demo users. */}
        <form action="/demo" method="post">
          <Button type="submit" size="lg">
            Try with a sample invoice
          </Button>
        </form>
        <GoogleSignInButton size="lg" variant="outline" />
      </div>
    </main>
  );
}
