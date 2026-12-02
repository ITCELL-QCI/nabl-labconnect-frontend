import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Payouts' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Payouts"
      phase="F7"
    >
      Pending and available balances, the Disburse button, and payout history.
    </PlaceholderPage>
  );
}
