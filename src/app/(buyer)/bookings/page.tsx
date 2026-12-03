import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { BuyerBookings } from '@/features/booking/BuyerBookings';

export const metadata: Metadata = { title: 'My bookings' };

export default function Page() {
  return (
    // The filter in the address is only known at request time.
    <Suspense fallback={<Loading />}>
      <BuyerBookings />
    </Suspense>
  );
}
