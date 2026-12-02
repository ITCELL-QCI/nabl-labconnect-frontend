import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { ApplicationDetail } from '@/features/lab-application/ApplicationDetail';

export const metadata: Metadata = { title: 'Lab application' };

export default function Page() {
  return (
    // The id in the address is only known at request time.
    <Suspense fallback={<Loading />}>
      <ApplicationDetail />
    </Suspense>
  );
}
