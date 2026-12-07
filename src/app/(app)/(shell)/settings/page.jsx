import { Suspense } from 'react';
import { requireOnboardedUser } from '@/server/auth';
import { SettingsForm } from '@/components/settings/settings-form';
import { GmailConnection } from '@/components/settings/gmail-connection';
import { FormSkeleton } from '@/components/app/skeletons';
import { DeleteAccount } from '@/components/settings/delete-account';

export const metadata = { title: 'Settings · Nudge' };

/** @param {{ searchParams: Promise<{ gmail?: string }> }} props */
export default function SettingsPage({ searchParams }) {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Suspense fallback={<FormSkeleton rows={8} />}>
        <Settings searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/** @param {{ searchParams: Promise<{ gmail?: string }> }} props */
async function Settings({ searchParams }) {
  const [{ profile }, { gmail }] = await Promise.all([requireOnboardedUser(), searchParams]);
  return (
    <div className="grid gap-8">
      <GmailConnection connected={profile.gmail_connected} email={profile.gmail_email} result={gmail} />
      <SettingsForm profile={profile} timeZones={['UTC', ...Intl.supportedValuesOf('timeZone')]} />
      <DeleteAccount />
    </div>
  );
}
