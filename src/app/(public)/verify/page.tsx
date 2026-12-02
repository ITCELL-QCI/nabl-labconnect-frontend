import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Verify a report' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Verify a report"
      sub="Check that a report was issued through Lab Connect, using its ULR or by uploading the PDF."
      phase="F6"
    >
      Enter a ULR, or upload the PDF to check that it matches the file the lab released.
    </PlaceholderPage>
  );
}
