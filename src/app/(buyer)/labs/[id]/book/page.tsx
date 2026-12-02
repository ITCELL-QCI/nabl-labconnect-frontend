import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Book a test' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Book a test"
      phase="F4"
    >
      The booking form: item, batch, samples, dispatch, date and slot, and the lab’s request PDF.
    </PlaceholderPage>
  );
}
