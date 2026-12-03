import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { BookingDetailView } from '@/features/booking/BookingDetailView';

export const metadata: Metadata = { title: 'Booking' };

export default function Page() {
  return (
    // The id in the address is only known at request time.
    <Suspense fallback={<Loading />}>
      <BookingDetailView />
    </Suspense>
  );
}
