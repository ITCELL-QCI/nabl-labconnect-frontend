import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { VerifyView } from '@/features/reports/VerifyView';

export const metadata: Metadata = { title: 'Verify a report' };

export default function Page() {
  return (
    // The ULR lives in the address (?ulr=), which is only known at request time.
    <Suspense fallback={<Loading />}>
      <VerifyView />
    </Suspense>
  );
}
