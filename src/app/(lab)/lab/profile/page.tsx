import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { LabProfileView } from '@/features/lab-profile/LabProfileView';

export const metadata: Metadata = { title: 'Lab profile' };

export default function Page() {
  return (
    <>
      <PageHeader title="Lab profile" sub="What buyers see when they search. Prices are per sample, before GST." />
      <LabProfileView />
    </>
  );
}
