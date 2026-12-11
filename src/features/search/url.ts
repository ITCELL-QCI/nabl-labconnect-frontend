/**
 * The search screen keeps its filters and sort order in the address, so a search can be
 * reloaded, shared and reached with the back button. These functions are the only place that
 * reads or writes those parameters.
 */
import { LAB_SEARCH_SORTS, type LabSearchSort, type RouteQueryInput } from '@/contract';

export const SEARCH_PATH = '/search';
export const SEARCH_PAGE_SIZE = 20;

/** Choices of the Turnaround dropdown, in days. */
export const TAT_CHOICES = [2, 3, 5] as const;

export const SORT_CHOICES: readonly (readonly [LabSearchSort, string])[] = [
  ['name', 'Alphabetical'],
  ['best', 'Best match'],
  ['price', 'Lowest price'],
  ['tat', 'Fastest'],
  ['distance', 'Nearest'],
];

/** The prototype's suggestion chips. */
export const SUGGESTIONS = ['IS 1786 tensile', 'Lead paint', 'Salt spray', 'Effluent COD', 'Fasteners proof load', 'Melt flow'];

export interface SearchState {
  q: string;
  city: string;
  discipline: string;
  /** Longest turnaround in days as text; empty for any. */
  tat: string;
  sort: LabSearchSort;
  page: number;
}

export const EMPTY_SEARCH: SearchState = { q: '', city: '', discipline: '', tat: '', sort: 'name', page: 1 };

interface ParamsLike {
  get(name: string): string | null;
}

function positiveInt(text: string | null): number | null {
  if (!text || !/^\d{1,4}$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 ? value : null;
}

/** Reads the state from the address. Anything unreadable falls back to its default. */
export function parseSearchState(params: ParamsLike): SearchState {
  const sort = params.get('sort');
  const tat = positiveInt(params.get('tat'));
  return {
    q: (params.get('q') ?? '').trim().slice(0, 200),
    city: (params.get('city') ?? '').trim(),
    discipline: (params.get('discipline') ?? '').trim(),
    tat: tat !== null && tat <= 365 ? String(tat) : '',
    sort: (LAB_SEARCH_SORTS as readonly string[]).includes(sort ?? '') ? (sort as LabSearchSort) : 'name',
    page: positiveInt(params.get('page')) ?? 1,
  };
}

/** The address of a search. Defaults are left out, so an empty search is just `/search`. */
export function searchHref(state: Partial<SearchState>): string {
  const full = { ...EMPTY_SEARCH, ...state };
  const params = new URLSearchParams();
  if (full.q.trim()) params.set('q', full.q.trim());
  if (full.city) params.set('city', full.city);
  if (full.discipline) params.set('discipline', full.discipline);
  if (full.tat) params.set('tat', full.tat);
  if (full.sort !== 'name') params.set('sort', full.sort);
  if (full.page > 1) params.set('page', String(full.page));
  const query = params.toString();
  return query ? `${SEARCH_PATH}?${query}` : SEARCH_PATH;
}

/** A change to the filters or the sort order starts again at page 1. */
export function withChange(state: SearchState, change: Partial<Omit<SearchState, 'page'>>): SearchState {
  return { ...state, ...change, page: 1 };
}

/** The `GET /search/labs` query for a state. */
export function toSearchQuery(state: SearchState): RouteQueryInput<'searchLabs'> {
  return {
    q: state.q || undefined,
    city: state.city || undefined,
    discipline: state.discipline || undefined,
    maxTatDays: state.tat ? Number(state.tat) : undefined,
    sort: state.sort,
    page: state.page,
    pageSize: SEARCH_PAGE_SIZE,
  };
}

/** "See other labs for these tests": a search for the first booked test, as in the prototype. */
export function alternativesHref(lines: readonly { parameter: string }[]): string {
  const first = lines[0]?.parameter.split(',')[0]?.trim() ?? '';
  return searchHref({ q: first });
}
