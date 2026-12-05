import { Suspense } from 'react';
import { requireOnboardedUser } from '@/server/auth';
import { SettingsForm } from '@/components/settings/settings-form';
import { FormSkeleton } from '@/components/app/skeletons';

export const metadata = { title: 'Settings · Nudge' };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Suspense fallback={<FormSkeleton rows={8} />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const { profile } = await requireOnboardedUser();
  return <SettingsForm profile={profile} timeZones={['UTC', ...Intl.supportedValuesOf('timeZone')]} />;
}
