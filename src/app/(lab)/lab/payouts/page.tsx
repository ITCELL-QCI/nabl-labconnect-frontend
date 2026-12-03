import type { Metadata } from 'next';
import { PayoutsView } from '@/features/lab-money/PayoutsView';

export const metadata: Metadata = { title: 'Payouts' };

export default function Page() {
  return <PayoutsView />;
}
