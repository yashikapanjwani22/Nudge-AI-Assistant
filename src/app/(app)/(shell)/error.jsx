'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';

/** Error boundary for the signed-in app: the header stays, the page offers a retry. */
export default function AppError({ error, retry }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto grid max-w-md place-items-center gap-4 py-16 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Something went wrong on our side</h1>
      <p className="text-muted-foreground text-sm">
        Your data is safe. Try again, and if it keeps happening, tell us with the Feedback button.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </div>
  );
}
