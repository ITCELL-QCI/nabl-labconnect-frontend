import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Ledger' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Ledger"
      phase="F8"
    >
      Ledger entries by account, and payout history.
    </PlaceholderPage>
  );
}
