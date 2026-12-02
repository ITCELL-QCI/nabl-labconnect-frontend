import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Operations overview' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Operations overview"
      sub="Live state of every booking on the platform."
      phase="F8"
    >
      Counts by stage, exceptions, lab reply timers and recent activity.
    </PlaceholderPage>
  );
}
