import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Reports' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Reports"
      sub="Reports released to your organisation. Each one can be checked on the verify page with its ULR."
      phase="F6"
    >
      The list of released reports with their PDFs.
    </PlaceholderPage>
  );
}
