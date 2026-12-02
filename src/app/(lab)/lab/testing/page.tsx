import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Testing' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Testing"
      sub="Bookings in testing."
      phase="F6"
    >
      Upload the report PDF, type the ULR, and release it to the buyer.
    </PlaceholderPage>
  );
}
