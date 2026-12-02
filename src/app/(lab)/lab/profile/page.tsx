import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Lab profile' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Lab profile"
      phase="F2"
    >
      Your tests and prices, receiving slots, holidays, bank account and request PDF template.
    </PlaceholderPage>
  );
}
