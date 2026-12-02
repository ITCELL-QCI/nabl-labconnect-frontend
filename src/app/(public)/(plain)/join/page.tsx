import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { JoinForm } from '@/features/lab-application/JoinForm';

export const metadata: Metadata = { title: 'Join as a lab' };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Join as a lab"
        sub="For NABL-accredited labs that want to take bookings on Lab Connect. Download the application form, fill it in, and send it with your certificates."
      />
      <JoinForm />
    </>
  );
}
