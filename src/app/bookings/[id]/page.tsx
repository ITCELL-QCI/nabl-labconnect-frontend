import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Booking' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Booking"
      phase="F4"
    >
      Booking detail for every role: progress, the next action, tests, sample, payment and activity.
    </PlaceholderPage>
  );
}
