import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { SharedReportView } from '@/features/reports/SharedReportView';

export const metadata: Metadata = { title: 'Shared report', robots: { index: false } };

export default function Page() {
  return (
    // The token in the address is only known at request time.
    <Suspense fallback={<Loading />}>
      <SharedReportView />
    </Suspense>
  );
}
