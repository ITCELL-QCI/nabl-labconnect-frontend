import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Refunds' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Refunds"
      phase="F8"
    >
      Refunds created by rule, waiting to be processed.
    </PlaceholderPage>
  );
}
