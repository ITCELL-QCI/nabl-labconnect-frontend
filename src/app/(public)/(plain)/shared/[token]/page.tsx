import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Shared report' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Shared report"
      phase="F6"
    >
      A report opened from a share link.
    </PlaceholderPage>
  );
}
