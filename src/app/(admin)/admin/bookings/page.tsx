import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'All bookings' };

export default function Page() {
  return (
    <PlaceholderPage
      title="All bookings"
      phase="F8"
    >
      Every booking on the platform, with filters.
    </PlaceholderPage>
  );
}
