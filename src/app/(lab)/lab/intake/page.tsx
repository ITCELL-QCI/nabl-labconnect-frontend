import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Sample intake' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Sample intake"
      sub="Samples that are due or have arrived."
      phase="F6"
    >
      Check each sample in against its booking with the intake checklist and photos.
    </PlaceholderPage>
  );
}
