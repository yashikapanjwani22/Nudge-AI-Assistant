import { Skeleton } from '@/components/ui/skeleton';

export default function OnboardingLoading() {
  return (
    <div className="mx-auto w-full max-w-lg space-y-4 p-4 py-10 sm:p-8" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-48" />
    </div>
  );
}
