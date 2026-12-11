/**
 * The test-first search (`/search/tests`) keeps its filters and sort in the address, like the lab
 * search. These functions are the only place that reads or writes those parameters. The filter
 * fields (q, city, discipline, tat) are shared with the lab search; only the sort options differ.
 */
import { TEST_SEARCH_SORTS, type RouteQueryInput, type TestSearchSort } from '@/contract';
import type { SearchFilters } from './SearchForm';

export const TEST_SEARCH_PATH = '/search/tests';
export const TEST_SEARCH_PAGE_SIZE = 20;

export const TEST_SORT_CHOICES: readonly (readonly [TestSearchSort, string])[] = [
  ['best', 'Best match'],
  ['price', 'Lowest price'],
  ['tat', 'Fastest'],
];

export interface TestSearchState extends SearchFilters {
  sort: TestSearchSort;
  page: number;
}

export const EMPTY_TEST_SEARCH: TestSearchState = { q: '', city: '', discipline: '', tat: '', sort: 'best', page: 1 };

interface ParamsLike {
  get(name: string): string | null;
}

function positiveInt(text: string | null): number | null {
  if (!text || !/^\d{1,4}$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 ? value : null;
}

/** Reads the state from the address. Anything unreadable falls back to its default. */
export function parseTestSearchState(params: ParamsLike): TestSearchState {
  const sort = params.get('sort');
  const tat = positiveInt(params.get('tat'));
  return {
    q: (params.get('q') ?? '').trim().slice(0, 200),
    city: (params.get('city') ?? '').trim(),
    discipline: (params.get('discipline') ?? '').trim(),
    tat: tat !== null && tat <= 365 ? String(tat) : '',
    sort: (TEST_SEARCH_SORTS as readonly string[]).includes(sort ?? '') ? (sort as TestSearchSort) : 'best',
    page: positiveInt(params.get('page')) ?? 1,
  };
}

/** The address of a test search. Defaults are left out, so an empty search is just `/search/tests`. */
export function testSearchHref(state: Partial<TestSearchState>): string {
  const full = { ...EMPTY_TEST_SEARCH, ...state };
  const params = new URLSearchParams();
  if (full.q.trim()) params.set('q', full.q.trim());
  if (full.city) params.set('city', full.city);
  if (full.discipline) params.set('discipline', full.discipline);
  if (full.tat) params.set('tat', full.tat);
  if (full.sort !== 'best') params.set('sort', full.sort);
  if (full.page > 1) params.set('page', String(full.page));
  const query = params.toString();
  return query ? `${TEST_SEARCH_PATH}?${query}` : TEST_SEARCH_PATH;
}

/** A change to the filters or the sort order starts again at page 1. */
export function withTestChange(state: TestSearchState, change: Partial<Omit<TestSearchState, 'page'>>): TestSearchState {
  return { ...state, ...change, page: 1 };
}

/** The `GET /search/tests` query for a state. */
export function toTestSearchQuery(state: TestSearchState): RouteQueryInput<'searchTests'> {
  return {
    q: state.q || undefined,
    city: state.city || undefined,
    discipline: state.discipline || undefined,
    maxTatDays: state.tat ? Number(state.tat) : undefined,
    sort: state.sort,
    page: state.page,
    pageSize: TEST_SEARCH_PAGE_SIZE,
  };
}
