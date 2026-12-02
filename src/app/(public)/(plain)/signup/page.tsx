import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Create a buyer account' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Create a buyer account"
      sub="For manufacturers who want to book tests."
      phase="F1"
    >
      Sign-up with organisation, GSTIN and site address.
    </PlaceholderPage>
  );
}
