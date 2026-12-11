import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { TestSearchView } from '@/features/search/TestSearchView';

export const metadata: Metadata = { title: 'Find a test' };

export default function Page() {
  return (
    // The filters in the address are only known at request time.
    <Suspense fallback={<Loading />}>
      <TestSearchView />
    </Suspense>
  );
}
