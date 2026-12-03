import type { Metadata } from 'next';
import { ButtonLink, PageHeader } from '@/components/ui';
import { LabsTable } from '@/features/admin-labs/LabsTable';

export const metadata: Metadata = { title: 'Labs' };

/** Every lab: accreditation (suspend, restore), bookability and the payout bank account to verify. */
export default function Page() {
  return (
    <>
      <PageHeader
        title="Labs"
        sub="Mirror NABL accreditation changes and verify payout bank accounts. Suspending a lab flags its open bookings for you to decide; a lab is paid out only to a verified account."
        actions={
          <ButtonLink href="/admin/labs/new" variant="primary">
            Create lab
          </ButtonLink>
        }
      />
      <LabsTable />
    </>
  );
}
