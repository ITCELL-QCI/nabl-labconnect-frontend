import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Labs' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Labs"
      phase="F8"
    >
      All labs, with suspend and create-lab actions.
    </PlaceholderPage>
  );
}
