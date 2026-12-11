'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { SEARCH_SUGGEST_MIN_LENGTH, type RouteQueryInput } from '@/contract';
import { callApi } from '@/lib/api';

export const searchKeys = {
  labs: (query: RouteQueryInput<'searchLabs'>) => ['search', 'labs', query] as const,
  tests: (query: RouteQueryInput<'searchTests'>) => ['search', 'tests', query] as const,
  suggest: (q: string) => ['search', 'suggest', q] as const,
  lab: (id: string) => ['labs', 'detail', id] as const,
  slotsOfLab: (id: string) => ['labs', 'slots', id] as const,
  slots: (id: string, date: string) => ['labs', 'slots', id, date] as const,
};

/** Labs matching a search. A logged-in buyer's default site is the origin of the distances. */
export function useSearchLabs(query: RouteQueryInput<'searchLabs'>) {
  return useQuery({
    queryKey: searchKeys.labs(query),
    queryFn: () => callApi('searchLabs', { query }),
    placeholderData: keepPreviousData,
  });
}

/** Tests matching a search: one row per test-at-a-lab, for the test-first search page. */
export function useSearchTests(query: RouteQueryInput<'searchTests'>) {
  return useQuery({
    queryKey: searchKeys.tests(query),
    queryFn: () => callApi('searchTests', { query }),
    placeholderData: keepPreviousData,
  });
}

/**
 * Suggestions for the search box's text. Pass the debounced text. Nothing is asked for under
 * `SEARCH_SUGGEST_MIN_LENGTH` characters; an answer that arrives after newer text is dropped (the
 * request is aborted), and the previous list stays up while the next loads, so it does not flicker.
 */
export function useSearchSuggestions(text: string) {
  const q = text.trim().toLowerCase();
  return useQuery({
    queryKey: searchKeys.suggest(q),
    queryFn: ({ signal }) => callApi('searchSuggest', { query: { q } }, { signal }),
    enabled: q.length >= SEARCH_SUGGEST_MIN_LENGTH,
    placeholderData: keepPreviousData,
    // What labs offer changes rarely; the same text in the next few minutes is answered from memory.
    staleTime: 5 * 60_000,
  });
}

/** The public lab page with its tests. */
export function useLabDetail(id: string) {
  return useQuery({ queryKey: searchKeys.lab(id), queryFn: () => callApi('labDetail', { params: { id } }) });
}

/** What is left of each of the lab's slots on one date. `date` is null while no valid date is chosen. */
export function useLabSlotAvailability(id: string, date: string | null) {
  return useQuery({
    queryKey: searchKeys.slots(id, date ?? ''),
    queryFn: () => callApi('labSlotAvailability', { params: { id }, query: { date: date ?? '' } }),
    enabled: date !== null,
    // Other buyers take and release places all the time.
    staleTime: 0,
  });
}
