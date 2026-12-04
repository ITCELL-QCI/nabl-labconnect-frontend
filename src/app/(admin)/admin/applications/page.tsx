import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { ApplicationsList } from '@/features/lab-application/ApplicationsList';

export const metadata: Metadata = { title: 'Lab applications' };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Lab applications"
        sub="Labs that asked to join. Check the application form and certificates, then approve or reject. Approving creates the lab and emails its user a link to sign in."
      />
      <ApplicationsList />
    </>
  );
}
