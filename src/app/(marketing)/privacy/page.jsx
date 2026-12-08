import Link from 'next/link';
import { Prose } from '@/components/marketing/prose';

export const metadata = { title: 'Privacy · Nudge' };

export default function PrivacyPage() {
  return (
    <Prose title="Privacy" updated="December 6, 2026">
      <p>
        Nudge is a beta product run by one person. This page says, in plain language, what Nudge stores, who
        processes it, and how to delete it.
      </p>

      <h2>What Nudge stores</h2>
      <ul>
        <li>
          <strong>Your account:</strong> your Google name and email, the business name, time zone and reminder
          preferences you choose, and your onboarding answers (how late clients usually pay, how many invoices
          you send).
        </li>
        <li>
          <strong>Your invoices:</strong> client name and email, invoice number, amount, dates, payment
          instructions and, if you upload one, the PDF (in private storage only your account can read).
        </li>
        <li>
          <strong>Your reminders:</strong> the drafted and edited email text, its schedule and whether it was
          sent.
        </li>
        <li>
          <strong>Gmail access, if you connect it:</strong> a refresh token, encrypted (AES-256-GCM) before it
          is stored. Nudge asks only for permission to <em>send</em> email. It cannot read your inbox.
        </li>
        <li>
          <strong>Feedback</strong> you choose to send, and a log of AI requests (timing and success, not
          their content).
        </li>
      </ul>
      <p>
        Every table is protected by row-level security, so each account can reach only its own rows. Nudge
        does not sell data and shows no ads.
      </p>

      <h2>Who processes it</h2>
      <ul>
        <li>
          <strong>Supabase</strong>: database, sign-in and file storage.
        </li>
        <li>
          <strong>Vercel</strong>: hosting.
        </li>
        <li>
          <strong>Google</strong>: sign-in, sending reminders through your Gmail, and the Gemini AI that reads
          uploaded invoices and drafts reminders. Nudge uses Gemini&apos;s free tier, under which Google may
          use the content it receives to improve its products, and people may review it. Don&apos;t upload an
          invoice you aren&apos;t comfortable sharing on those terms: you can type it in instead (drafting
          still uses the invoice details, but never the PDF).
        </li>
        <li>
          <strong>Groq</strong>: a backup AI provider, used only if Gemini is unavailable.
        </li>
        <li>
          <strong>Brevo</strong>: sends you the daily summary email, which lists the reminders waiting for
          your OK (client name, invoice number, amount). It goes only to you.
        </li>
        <li>
          <strong>PostHog</strong>: product analytics. It receives a random account ID and what you did (for
          example &ldquo;invoice added&rdquo;), with amounts only as ranges. Never your email, your
          clients&apos; names or emails, invoice numbers, or email text. Location tracking, session recording
          and automatic click tracking are turned off.
        </li>
      </ul>

      <h2>Emails to your clients</h2>
      <p>
        Reminders go only to the client email you entered, only for unpaid invoices, and by default only after
        you approve each one. Marking an invoice paid cancels every reminder that hasn&apos;t gone out.
      </p>

      <h2>Deleting your data</h2>
      <p>
        <strong>Settings → Delete my account</strong> removes your account, clients, invoices, reminders,
        feedback and uploaded PDFs, revokes Nudge&apos;s Gmail access at Google, and asks PostHog to delete
        your analytics profile and events. It takes effect immediately and can&apos;t be undone. Emails
        already delivered stay in your Gmail and your clients&apos; inboxes.
      </p>
      <p>
        You can also disconnect Gmail on its own in Settings, or remove Nudge at{' '}
        <a href="https://myaccount.google.com/permissions" rel="noreferrer" target="_blank">
          myaccount.google.com/permissions
        </a>
        .
      </p>

      <h2>Questions</h2>
      <p>
        Use the Feedback button inside the app. See also the <Link href="/terms">Terms</Link>.
      </p>
    </Prose>
  );
}
