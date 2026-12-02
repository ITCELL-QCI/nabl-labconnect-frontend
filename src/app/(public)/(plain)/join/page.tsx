import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Join as a lab' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Join as a lab"
      sub="For NABL-accredited labs that want to take bookings on Lab Connect."
      phase="F2"
    >
      Download the application PDF, fill in the basic fields, and upload the filled PDF with your certificates.
    </PlaceholderPage>
  );
}
