import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Audit log' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Audit log"
      phase="F8"
    >
      Admin actions outside a booking: lab approvals and suspensions, settings changes, refunds.
    </PlaceholderPage>
  );
}
