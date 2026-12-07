import { redirect } from 'next/navigation';
import { requireUser } from '@/server/auth';
import { Analytics } from '@/components/app/analytics';
import { OnboardingWizard } from '@/components/onboarding/onboarding-wizard';

export const metadata = { title: 'Welcome · Nudge' };

export default async function OnboardingPage() {
  const { profile } = await requireUser();
  if (profile.onboarded_at) redirect('/dashboard');

  return (
    <main className="mx-auto w-full max-w-lg flex-1 p-4 py-10 sm:p-8">
      <Analytics userId={profile.id} isDemo={profile.is_demo} />
      <OnboardingWizard
        defaults={{
          fullName: profile.full_name ?? '',
          businessName: profile.business_name ?? '',
          timeZone: profile.timezone,
        }}
        timeZones={['UTC', ...Intl.supportedValuesOf('timeZone')]}
      />
    </main>
  );
}
