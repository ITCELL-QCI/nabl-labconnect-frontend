import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Bookings' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Bookings"
      phase="F4"
    >
      Every booking for your lab.
    </PlaceholderPage>
  );
}
