import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Lab page' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Lab page"
      phase="F3"
    >
      The lab’s accredited tests with prices and turnaround, and the start of a booking.
    </PlaceholderPage>
  );
}
