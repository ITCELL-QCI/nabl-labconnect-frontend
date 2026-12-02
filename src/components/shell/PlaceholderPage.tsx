import type { ReactNode } from 'react';
import { EmptyState, PageHeader, Panel } from '@/components/ui';

export interface PlaceholderPageProps {
  title: string;
  /** The line under the title, as it will read on the finished screen. */
  sub?: ReactNode;
  /** Build phase from PLAN B-4 that delivers this screen, e.g. "F3". */
  phase: string;
  /** What the finished screen will do, in one sentence. */
  children?: ReactNode;
}

/** Stand-in for a screen that a later phase builds. Keeps navigation working end to end. */
export function PlaceholderPage({ title, sub, phase, children }: PlaceholderPageProps) {
  return (
    <>
      <PageHeader title={title} sub={sub} />
      <Panel>
        <EmptyState title={`Coming in phase ${phase}`}>{children ?? 'This screen is not built yet.'}</EmptyState>
      </Panel>
    </>
  );
}
