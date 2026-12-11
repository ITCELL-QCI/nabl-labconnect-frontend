'use client';

import { useQuery } from '@tanstack/react-query';
import { callApi } from '@/lib/api';

/** The NABL 120 list changes only with a new edition, so it is fetched once per visit. */
const forever = { staleTime: Infinity, gcTime: Infinity } as const;

/** Every discipline with its product groups. */
export function useNablGroups() {
  return useQuery({ queryKey: ['nabl', 'groups'], queryFn: () => callApi('nablGroups'), ...forever });
}

/** The products of a group, in NABL 120 order. */
export function useNablGroupProducts(groupCode: string) {
  return useQuery({
    queryKey: ['nabl', 'products', 'group', groupCode],
    queryFn: async () => (await callApi('nablProducts', { query: { groupCode } })).products,
    enabled: groupCode !== '',
    ...forever,
  });
}

/** Products whose name matches `q` (two characters or more), best match first. */
export function useNablProductSearch(q: string) {
  const text = q.trim();
  return useQuery({
    queryKey: ['nabl', 'products', 'search', text.toLowerCase()],
    queryFn: async () => (await callApi('nablProducts', { query: { q: text } })).products,
    enabled: text.length >= 2,
    staleTime: 5 * 60_000,
  });
}
