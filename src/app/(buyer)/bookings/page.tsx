import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'My bookings' };

export default function Page() {
  return (
    <PlaceholderPage
      title="My bookings"
      phase="F4"
    >
      Your bookings, filtered by what needs your action, in progress, completed, and cancelled or expired.
    </PlaceholderPage>
  );
}
