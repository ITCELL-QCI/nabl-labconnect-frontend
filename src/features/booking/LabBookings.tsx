'use client';

import { PageHeader } from '@/components/ui';
import { useSession } from '@/lib/session-context';
import { BookingsList, LAB_VIEWS } from './BookingsList';

/** The lab's "Bookings": everything at its site, by state. */
export function LabBookings() {
  const session = useSession();
  return (
    <>
      <PageHeader title="Bookings" sub={session?.orgName} />
      <BookingsList role="lab" choices={LAB_VIEWS} emptyTitle="No bookings in this view." />
    </>
  );
}
