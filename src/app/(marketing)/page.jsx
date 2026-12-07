import { CheckCircle2, FileText, Mail, ShieldCheck } from 'lucide-react';
import { GoogleSignInButton } from '@/components/auth/google-sign-in-button';
import { Button } from '@/components/ui/button';

/** Landing page. Copy: docs/copy-deck.md (built from the research language). */

const STEPS = [
  {
    title: 'Add an invoice',
    body: 'Upload the PDF you already sent, or type in the basics. Nudge picks out the client, amount and due date.',
  },
  {
    title: 'Review the reminders',
    body: 'Three emails are drafted and scheduled: friendly, then a follow-up, then a final notice. Edit or change the tone.',
  },
  {
    title: 'Get paid',
    body: 'Mark the invoice paid and every pending reminder is cancelled. Nothing ever goes out for a paid invoice.',
  },
];

const PROOF = [
  {
    icon: FileText,
    title: 'Works with any invoice',
    body: 'Keep your invoicing tool. Upload the PDF or type it in.',
  },
  {
    icon: ShieldCheck,
    title: 'You approve every email',
    body: 'Nothing reaches a client until you say so, unless you turn on auto-send.',
  },
  {
    icon: Mail,
    title: 'Sent from your own Gmail',
    body: 'Or copy it into any mail app. Nudge can send email but can’t read your inbox.',
  },
];

const PREVIEW = [
  { step: 'Friendly reminder', when: 'On the due date', state: 'Sent' },
  { step: 'Follow-up', when: '7 days late', state: 'Needs your OK' },
  { step: 'Final notice', when: '14 days late', state: 'Scheduled' },
];

const FAQ = [
  {
    q: 'Does Nudge create invoices?',
    a: 'No. It handles what happens after you send one: the reminders.',
  },
  {
    q: 'Can Nudge read my email?',
    a: 'No. If you connect Gmail, Nudge asks only for permission to send. You can disconnect at any time.',
  },
  {
    q: 'Will it email my client without asking me?',
    a: 'Not unless you turn on auto-send. By default every reminder waits for your OK, and you get one daily summary.',
  },
  {
    q: 'What does it cost?',
    a: 'Nothing while in beta. Nudge never handles your money; clients pay you the way they always have.',
  },
];

function TryButtons({ className = '' }) {
  return (
    <div className={`flex flex-wrap justify-center gap-3 ${className}`}>
      {/* POST, so link previews and crawlers can't create demo users. */}
      <form action="/demo" method="post">
        <Button type="submit" size="lg">
          Try with a sample invoice
        </Button>
      </form>
      <GoogleSignInButton size="lg" variant="outline" />
    </div>
  );
}

export default function LandingPage() {
  return (
    <main>
      <section className="mx-auto flex max-w-3xl flex-col items-center gap-6 px-4 pt-16 pb-12 text-center sm:pt-24">
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Stop putting off the &ldquo;just checking in&rdquo; email.
        </h1>
        <p className="text-muted-foreground max-w-xl text-lg text-balance">
          Nudge writes and schedules your payment reminders. Friendly, then firm, never awkward.
        </p>
        <TryButtons />
        <p className="text-muted-foreground text-xs">
          The sample needs no sign-up, and nothing is emailed to anyone.
        </p>
      </section>

      <section aria-label="Example reminder sequence" className="mx-auto max-w-xl px-4 pb-16">
        <div className="bg-card rounded-xl border p-5 shadow-sm">
          <div className="flex items-baseline justify-between gap-3 border-b pb-3">
            <p className="font-medium">Invoice #1042 · Acme Studio</p>
            <p className="text-sm tabular-nums">$1,800.00</p>
          </div>
          <ol className="mt-3 space-y-3">
            {PREVIEW.map((p, i) => (
              <li key={p.step} className="flex items-center gap-3 text-sm">
                <span className="bg-muted grid size-6 shrink-0 place-items-center rounded-full text-xs font-medium">
                  {i + 1}
                </span>
                <span className="flex-1">
                  <span className="font-medium">{p.step}</span>
                  <span className="text-muted-foreground"> · {p.when}</span>
                </span>
                <span className="text-muted-foreground text-xs">{p.state}</span>
              </li>
            ))}
          </ol>
          <p className="text-muted-foreground mt-4 border-t pt-3 text-xs">Example only.</p>
        </div>
      </section>

      <section className="bg-muted/40 border-y">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-8">
          <h2 className="text-center text-2xl font-semibold tracking-tight">How it works</h2>
          <ol className="mt-8 grid gap-6 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="space-y-2">
                <p className="text-muted-foreground text-sm font-medium">Step {i + 1}</p>
                <h3 className="font-semibold">{s.title}</h3>
                <p className="text-muted-foreground text-sm">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-8">
        <h2 className="text-center text-2xl font-semibold tracking-tight">
          For the clients you can&apos;t ask for a deposit.
        </h2>
        <p className="text-muted-foreground mx-auto mt-3 max-w-2xl text-center text-balance">
          Ongoing clients, net-30 terms you didn&apos;t choose, a relationship you want to keep. Nudge does
          the chasing in your voice, so asking for your money stops feeling like a favour.
        </p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-3">
          {PROOF.map(({ icon: Icon, title, body }) => (
            <li key={title} className="rounded-xl border p-5">
              <Icon className="text-primary size-5" aria-hidden />
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="text-muted-foreground mt-1 text-sm">{body}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-14 sm:px-8">
        <h2 className="text-2xl font-semibold tracking-tight">Questions</h2>
        <dl className="mt-6 divide-y rounded-xl border">
          {FAQ.map(({ q, a }) => (
            <div key={q} className="p-5">
              <dt className="flex items-start gap-2 font-medium">
                <CheckCircle2 className="text-primary mt-0.5 size-4 shrink-0" aria-hidden />
                {q}
              </dt>
              <dd className="text-muted-foreground mt-1 pl-6 text-sm">{a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="border-t">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 px-4 py-14 text-center">
          <h2 className="text-2xl font-semibold tracking-tight">See your first reminders in 30 seconds.</h2>
          <TryButtons />
        </div>
      </section>
    </main>
  );
}
