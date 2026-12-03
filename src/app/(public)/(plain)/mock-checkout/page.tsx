import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading } from '@/components/ui';
import { MockCheckoutView } from '@/features/payment/MockCheckoutView';

export const metadata: Metadata = { title: 'Pay securely', robots: { index: false } };

export default function Page() {
  return (
    // The order id lives in the address (?order=), which is only known at request time.
    <Suspense fallback={<Loading />}>
      <MockCheckoutView />
    </Suspense>
  );
}
