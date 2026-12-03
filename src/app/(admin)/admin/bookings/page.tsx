import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { AdminBookingsView } from '@/features/admin/AdminBookingsView';

export const metadata: Metadata = { title: 'All bookings' };

export default function Page() {
  return (
    // The filters in the address are only known at request time.
    <Suspense fallback={<Loading />}>
      <AdminBookingsView />
    </Suspense>
  );
}
