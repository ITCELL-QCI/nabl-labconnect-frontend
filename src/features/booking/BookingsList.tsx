'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BOOKING_LIST_VIEWS, type BookingListView, type Role } from '@/contract';
import { EmptyState, ErrorState, FilterChip, FilterRow, Loading, Pager, Panel } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { BookingRows } from './BookingRows';
import { BOOKINGS_PAGE_SIZE, useBookings } from './hooks';

export interface BookingViewChoice {
  view: BookingListView;
  label: string;
}

/** The buyer's filter chips (the prototype's "My bookings"). */
export const BUYER_VIEWS: readonly BookingViewChoice[] = [
  { view: 'all', label: 'All' },
  { view: 'needs_action', label: 'Needs your action' },
  { view: 'in_progress', label: 'In progress' },
  { view: 'completed', label: 'Completed' },
  { view: 'ended', label: 'Cancelled or expired' },
];

/** The lab's filter chips (the prototype's "Bookings"). */
export const LAB_VIEWS: readonly BookingViewChoice[] = [
  { view: 'active', label: 'Active' },
  { view: 'completed', label: 'Reports released' },
  { view: 'ended', label: 'Cancelled or expired' },
  { view: 'all', label: 'All' },
];

/** The view named in the address, or the first choice when it names none of them. */
export function readView(param: string | null, choices: readonly BookingViewChoice[]): BookingListView {
  const known = (BOOKING_LIST_VIEWS as readonly string[]).includes(param ?? '') && choices.some((c) => c.view === param);
  return known ? (param as BookingListView) : choices[0].view;
}

export interface BookingsListProps {
  role: Role;
  choices: readonly BookingViewChoice[];
  emptyTitle: string;
  emptyText?: string;
}

/** Filter chips with counts, then the bookings of the chosen view. The view and page live in the address. */
export function BookingsList({ role, choices, emptyTitle, emptyText }: BookingsListProps) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const view = readView(params.get('view'), choices);
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1);
  const list = useBookings({ view, page, pageSize: BOOKINGS_PAGE_SIZE });

  const go = (nextView: BookingListView, nextPage = 1) => {
    const query = new URLSearchParams();
    if (nextView !== choices[0].view) query.set('view', nextView);
    if (nextPage > 1) query.set('page', String(nextPage));
    const text = query.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  };

  return (
    <>
      <FilterRow role="group" aria-label="Show">
        {choices.map((choice) => (
          <FilterChip key={choice.view} on={view === choice.view} onClick={() => go(choice.view)}>
            {choice.label}
            {list.data ? ` (${list.data.viewCounts[choice.view] ?? 0})` : ''}
          </FilterChip>
        ))}
      </FilterRow>
      <Panel aria-busy={list.isFetching}>
        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState title="Could not load the bookings" onRetry={() => list.refetch()}>
            {errorMessage(list.error)}
          </ErrorState>
        ) : list.data.items.length === 0 ? (
          <EmptyState title={emptyTitle}>{emptyText}</EmptyState>
        ) : (
          <>
            <BookingRows items={list.data.items} role={role} />
            <Pager page={list.data.page} pageSize={BOOKINGS_PAGE_SIZE} total={list.data.total} onPage={(next) => go(view, next)} />
          </>
        )}
      </Panel>
    </>
  );
}
