import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Find an accredited lab' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Find an accredited lab"
      sub="Search by product, test or standard."
      phase="F3"
    >
      Search with city, discipline and turnaround filters, sorted by best match, price, speed or distance.
    </PlaceholderPage>
  );
}
