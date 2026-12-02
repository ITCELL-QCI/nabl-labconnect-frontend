import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { LabsTable } from '@/features/admin-labs/LabsTable';

export const metadata: Metadata = { title: 'Labs' };

/**
 * The labs list with bank account verification (phase F2).
 * Suspend, restore and "create lab" are added to this page in phase F8.
 */
export default function Page() {
  return (
    <>
      <PageHeader
        title="Labs"
        sub="Every lab on Lab Connect, with its accreditation and payout bank account. A lab can be paid out only after its bank account is verified here."
      />
      <LabsTable />
    </>
  );
}
