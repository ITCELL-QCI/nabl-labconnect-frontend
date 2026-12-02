'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { callApi } from '@/lib/api';

const keys = {
  lists: ['admin', 'labs', 'list'] as const,
  list: (q: string, page: number) => ['admin', 'labs', 'list', q, page] as const,
  one: (id: string) => ['admin', 'labs', 'one', id] as const,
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
    onSuccess: (lab) => {
      queryClient.setQueryData(keys.one(lab.id), lab);
      return queryClient.invalidateQueries({ queryKey: keys.lists });
    },
  });
}

/**
 * One lab as the admin sees it. The contract has no "lab by id" endpoint, so this searches the list by
 * certificate number and picks the lab with the given id; `null` when the list does not contain it.
 */
export function useAdminLab(id: string, nablCertNo: string) {
  return useQuery({
    queryKey: keys.one(id),
    queryFn: async () => {
      const found = await callApi('adminLabsList', { query: { q: nablCertNo, pageSize: 100 } });
      return found.items.find((lab) => lab.id === id) ?? null;
    },
  });
}
