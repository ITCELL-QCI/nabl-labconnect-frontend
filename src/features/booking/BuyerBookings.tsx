'use client';

import { ButtonLink, Icon, PageHeader } from '@/components/ui';
import { SEARCH_PATH } from '@/features/search/url';
import { useSession } from '@/lib/session-context';
import { BUYER_VIEWS, BookingsList } from './BookingsList';

/** "My bookings": the buyer organisation's bookings with the prototype's filter chips. */
export function BuyerBookings() {
  const session = useSession();
  return (
    <>
      <PageHeader
        title="My bookings"
        sub={[session?.orgName, session?.siteLabel].filter(Boolean).join(' · ')}
        actions={
          <ButtonLink href={SEARCH_PATH} variant="primary">
            <Icon name="search" /> Book a test
          </ButtonLink>
        }
      />
      <BookingsList role="buyer" choices={BUYER_VIEWS} emptyTitle="Nothing here." emptyText="Bookings you make appear in this list." />
    </>
  );
}
