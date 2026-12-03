import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { LabView } from '@/features/search/LabView';

export const metadata: Metadata = { title: 'Lab' };

export default function Page() {
  return (
    // The id in the address is only known at request time.
    <Suspense fallback={<Loading />}>
      <LabView />
    </Suspense>
  );
}
