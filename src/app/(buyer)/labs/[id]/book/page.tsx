import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { BookTestView } from '@/features/booking/BookTestView';

export const metadata: Metadata = { title: 'Book a test' };

export default function Page() {
  return (
    // The lab id and the chosen tests in the address are only known at request time.
    <Suspense fallback={<Loading />}>
      <BookTestView />
    </Suspense>
  );
}
