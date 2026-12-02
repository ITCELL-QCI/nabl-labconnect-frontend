'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi } from '@/lib/api';

const keys = {
  all: ['admin', 'labs'] as const,
  list: (q: string, page: number) => ['admin', 'labs', 'list', q, page] as const,
};

export const ADMIN_LABS_PAGE_SIZE = 20;

/** The admin's list of labs, by name. `q` matches name, city and certificate number. */
export function useAdminLabs(q: string, page: number) {
  return useQuery({
    queryKey: keys.list(q, page),
    queryFn: () => callApi('adminLabsList', { query: { q: q || undefined, page, pageSize: ADMIN_LABS_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
}

/** Mark a lab's bank account verified, or take the mark away. `id` is the lab site. */
export function useVerifyLabBankAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, verified }: { id: string; verified: boolean }) =>
      callApi('adminLabBankAccountVerify', { params: { id }, body: { verified } }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.all }),
  });
}
