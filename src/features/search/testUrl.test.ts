import { describe, expect, it } from 'vitest';
import { searchTestsQuerySchema } from '@/contract';
import { EMPTY_TEST_SEARCH, parseTestSearchState, testSearchHref, toTestSearchQuery, withTestChange } from './testUrl';

const read = (query: string) => parseTestSearchState(new URLSearchParams(query));

describe('test search state in the address', () => {
  it('is empty for a bare address', () => {
    expect(read('')).toEqual(EMPTY_TEST_SEARCH);
    expect(testSearchHref(EMPTY_TEST_SEARCH)).toBe('/search/tests');
  });

  it('reads the filters and the sort order', () => {
    expect(read('q=lead+paint&city=Pune&discipline=Chemical&tat=5&sort=price&page=2')).toEqual({
      q: 'lead paint',
      city: 'Pune',
      discipline: 'Chemical',
      tat: '5',
      sort: 'price',
      page: 2,
    });
  });

  it('rejects the lab-only sorts and falls back to best match', () => {
    expect(read('sort=distance').sort).toBe('best');
    expect(read('sort=name').sort).toBe('best');
    expect(read('page=0')).toEqual(EMPTY_TEST_SEARCH);
  });

  it('writes only what differs from the defaults, and round-trips', () => {
    const state = { q: 'salt spray', city: 'Navi Mumbai', discipline: '', tat: '3', sort: 'tat', page: 3 } as const;
    const href = testSearchHref(state);
    expect(href).toBe('/search/tests?q=salt+spray&city=Navi+Mumbai&tat=3&sort=tat&page=3');
    expect(read(href.split('?')[1])).toEqual(state);
  });

  it('goes back to page 1 when a filter or the sort changes', () => {
    const state = { ...EMPTY_TEST_SEARCH, q: 'cod', page: 4 };
    expect(withTestChange(state, { sort: 'price' })).toEqual({ ...state, sort: 'price', page: 1 });
  });

  it('builds a query the contract accepts', () => {
    const query = toTestSearchQuery(read('q=tensile&city=Pune&tat=2&sort=tat&page=2'));
    expect(query).toEqual({ q: 'tensile', city: 'Pune', discipline: undefined, maxTatDays: 2, sort: 'tat', page: 2, pageSize: 20 });
    expect(searchTestsQuerySchema.safeParse(query).success).toBe(true);
    expect(searchTestsQuerySchema.safeParse(toTestSearchQuery(EMPTY_TEST_SEARCH)).success).toBe(true);
  });
});
