import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { LabBookings } from '@/features/booking/LabBookings';

export const metadata: Metadata = { title: 'Bookings' };

export default function Page() {
  return (
    // The filter in the address is only known at request time.
    <Suspense fallback={<Loading />}>
      <LabBookings />
    </Suspense>
  );
}
