'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreatePayoutBody, RouteQueryInput } from '@/contract';
import { callApi } from '@/lib/api';

export const labMoneyKeys = {
  all: ['lab-money'] as const,
  balance: ['lab-money', 'balance'] as const,
  ledger: (query: RouteQueryInput<'labLedger'>) => ['lab-money', 'ledger', query] as const,
  payouts: (query: RouteQueryInput<'labPayoutsList'>) => ['lab-money', 'payouts', query] as const,
};

export const LAB_MONEY_PAGE_SIZE = 20;

/** Pending, available and paid-out totals, and whether a payout is possible. */
export function useLabBalance() {
  return useQuery({ queryKey: labMoneyKeys.balance, queryFn: () => callApi('labBalance'), refetchOnWindowFocus: true });
}

/** The lab's own ledger lines, newest first. */
export function useLabLedger(query: RouteQueryInput<'labLedger'>) {
  return useQuery({
    queryKey: labMoneyKeys.ledger(query),
    queryFn: () => callApi('labLedger', { query }),
    placeholderData: keepPreviousData,
  });
}

/** Payout history, newest first. */
export function useLabPayouts(query: RouteQueryInput<'labPayoutsList'>) {
  return useQuery({
    queryKey: labMoneyKeys.payouts(query),
    queryFn: () => callApi('labPayoutsList', { query }),
    placeholderData: keepPreviousData,
  });
}

/** "Disburse": pays the amount out to the verified bank account. Balance, ledger and history are fetched again. */
export function useDisburse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreatePayoutBody) => callApi('labPayoutCreate', { body }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: labMoneyKeys.all }),
  });
}
