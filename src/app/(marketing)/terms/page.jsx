import Link from 'next/link';
import { Prose } from '@/components/marketing/prose';

export const metadata = { title: 'Terms · Nudge' };

export default function TermsPage() {
  return (
    <Prose title="Terms" updated="December 6, 2026">
      <p>
        Nudge is a free beta. By using it you agree to these plain-language terms. They are not a substitute
        for legal advice.
      </p>

      <h2>What Nudge does</h2>
      <p>
        Nudge drafts, schedules and (if you connect Gmail) sends payment reminders for invoices you have
        already issued. It does not create invoices, collect payments or hold money.
      </p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Only add invoices you issued and clients you actually work with.</li>
        <li>
          Check reminders before approving them. AI drafts can be wrong; you are responsible for what is sent
          in your name.
        </li>
        <li>Don&apos;t use Nudge to send spam, harassment or anything unlawful.</li>
      </ul>

      <h2>The beta</h2>
      <ul>
        <li>
          Nudge is provided as is, without warranties. Reminders can be delayed or fail, for example if Gmail
          access is revoked, so keep your own records.
        </li>
        <li>
          Features may change, and the service may pause or end. If it ends, you&apos;ll be able to delete
          your data first.
        </li>
        <li>
          Nudge isn&apos;t liable for unpaid invoices, client relationships, or losses from using the service,
          to the extent the law allows.
        </li>
      </ul>

      <h2>Ending</h2>
      <p>
        You can stop at any time and delete everything from Settings. Accounts that abuse the service may be
        suspended.
      </p>

      <p>
        How data is handled: <Link href="/privacy">Privacy</Link>.
      </p>
    </Prose>
  );
}
