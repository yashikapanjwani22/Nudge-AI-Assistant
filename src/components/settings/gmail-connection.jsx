'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { disconnectGmailAction } from '@/server/actions/profile';

/** Messages for `/settings?gmail=…` after the OAuth round-trip. */
const RESULTS = {
  connected: { ok: true, text: 'Gmail connected. Approved reminders will now send from your address.' },
  access_denied: { ok: false, text: 'Gmail wasn’t connected: permission was declined.' },
  missing_scope: {
    ok: false,
    text: 'Please tick “Send email on your behalf” on Google’s screen, then try again.',
  },
  no_refresh_token: { ok: false, text: 'Google didn’t grant lasting access. Please try connecting again.' },
  no_verified_email: { ok: false, text: 'That Google account has no verified email address.' },
  state: { ok: false, text: 'The connection request expired. Please try again.' },
  error: { ok: false, text: 'Something went wrong connecting Gmail. Please try again.' },
};

/**
 * F3 – connect or disconnect Gmail (send-only permission).
 * @param {{ connected: boolean, email: string | null, result?: string }} props
 */
export function GmailConnection({ connected, email, result }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(/** @type {string | null} */ (null));
  // (a stale "connected" banner would contradict a later disconnect)
  const notice =
    result && !(result === 'connected' && !connected)
      ? (RESULTS[/** @type {keyof typeof RESULTS} */ (result)] ?? RESULTS.error)
      : null;

  return (
    <section className="grid gap-3 rounded-lg border p-4" aria-labelledby="gmail-heading">
      <div className="flex items-start gap-3">
        {connected ? (
          <CheckCircle2 className="mt-0.5 size-5 text-emerald-600" aria-hidden />
        ) : (
          <Mail className="text-muted-foreground mt-0.5 size-5" aria-hidden />
        )}
        <div className="grid flex-1 gap-1">
          <h2 id="gmail-heading" className="font-semibold">
            Gmail
          </h2>
          <p className="text-muted-foreground text-sm">
            {connected ? (
              <>
                Connected as <strong className="text-foreground">{email}</strong>. Reminders send from your
                own address.
              </>
            ) : (
              <>
                Send reminders from your own address. We only ask for permission to <em>send</em> email. We
                can&apos;t read your inbox. Without Gmail you can still copy each reminder into any mail app.
              </>
            )}
          </p>
        </div>
        {connected ? (
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setError(null);
                const res = await disconnectGmailAction();
                if (!res.ok) setError(res.message ?? 'Please try again.');
              })
            }
          >
            {pending ? 'Disconnecting…' : 'Disconnect'}
          </Button>
        ) : (
          // A plain link: the OAuth redirect needs a full navigation, not a client transition.
          <a href="/api/gmail/connect" className={buttonVariants({ size: 'sm' })}>
            Connect Gmail
          </a>
        )}
      </div>
      {notice && (
        <p role="status" className={notice.ok ? 'text-sm text-emerald-700' : 'text-destructive text-sm'}>
          {notice.text}
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
    </section>
  );
}
