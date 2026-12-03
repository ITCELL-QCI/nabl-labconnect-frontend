import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { SearchView } from '@/features/search/SearchView';

export const metadata: Metadata = { title: 'Find an accredited lab' };

export default function Page() {
  return (
    // The filters in the address are only known at request time.
    <Suspense fallback={<Loading />}>
      <SearchView />
    </Suspense>
  );
}
