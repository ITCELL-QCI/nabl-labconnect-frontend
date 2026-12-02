import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Requests' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Requests"
      sub="New booking requests waiting for your reply."
      phase="F4"
    >
      Accept, reject, or propose changes once (price, date, quantity per sample).
    </PlaceholderPage>
  );
}
