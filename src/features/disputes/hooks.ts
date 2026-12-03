'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CloseDisputeBody, RaiseDisputeBody, RateBookingBody, RouteQueryInput } from '@/contract';
import { bookingKeys, useBookingUpdate } from '@/features/booking/hooks';
import { callApi } from '@/lib/api';

const keys = {
  all: ['admin', 'disputes'] as const,
  list: (query: RouteQueryInput<'adminDisputesList'>) => ['admin', 'disputes', query] as const,
};

export const DISPUTES_PAGE_SIZE = 20;

/** The buyer disputes a released booking. Answers with the booking, now `DISPUTED`. */
export function useRaiseDispute() {
  return useBookingUpdate((input: { id: string; body: RaiseDisputeBody }) =>
    callApi('bookingDisputeRaise', { params: { id: input.id }, body: input.body }),
  );
}

/** The buyer rates the lab; sending again replaces the rating. Answers with the booking. */
export function useRateBooking() {
  return useBookingUpdate((input: { id: string; body: RateBookingBody }) =>
    callApi('bookingRate', { params: { id: input.id }, body: input.body }),
  );
}

/** The admin's disputes: open first, oldest first. */
export function useAdminDisputes(query: RouteQueryInput<'adminDisputesList'>) {
  return useQuery({
    queryKey: keys.list(query),
    queryFn: () => callApi('adminDisputesList', { query }),
    placeholderData: keepPreviousData,
  });
}

/** Closes a dispute with a note; the booking becomes `CLOSED`. No money moves. */
export function useCloseDispute() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; bookingId: string; body: CloseDisputeBody }) =>
      callApi('adminDisputeClose', { params: { id: input.id }, body: input.body }),
    onSettled: (_dispute, _error, input) =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        queryClient.invalidateQueries({ queryKey: bookingKeys.detail(input.bookingId) }),
        queryClient.invalidateQueries({ queryKey: bookingKeys.lists }),
      ]),
  });
}
