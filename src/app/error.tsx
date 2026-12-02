'use client';

import { PublicShell } from '@/components/shell';
import { ErrorState, Panel } from '@/components/ui';

/** Shown when a page fails on the server, for example when the API cannot be reached. */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <PublicShell hideSignIn>
      <Panel>
        <ErrorState title="This page could not be loaded" onRetry={retry}>
          {process.env.NODE_ENV === 'development' && error instanceof Error
            ? error.message
            : 'Please try again in a moment.'}
        </ErrorState>
      </Panel>
    </PublicShell>
  );
}
