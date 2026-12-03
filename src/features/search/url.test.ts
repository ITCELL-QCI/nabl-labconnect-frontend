import { describe, expect, it } from 'vitest';
import { searchLabsQuerySchema } from '@/contract';
import { EMPTY_SEARCH, alternativesHref, parseSearchState, searchHref, toSearchQuery, withChange } from './url';

const read = (query: string) => parseSearchState(new URLSearchParams(query));

describe('search state in the address', () => {
  it('is empty for a bare address', () => {
    expect(read('')).toEqual(EMPTY_SEARCH);
    expect(searchHref(EMPTY_SEARCH)).toBe('/search');
  });

  it('reads every filter and the sort order', () => {
    expect(read('q=IS+1786+tensile&city=Pune&discipline=Mechanical&tat=3&sort=price&page=2')).toEqual({
      q: 'IS 1786 tensile',
      city: 'Pune',
      discipline: 'Mechanical',
      tat: '3',
      sort: 'price',
      page: 2,
    });
  });

  it('falls back to defaults for values it cannot read', () => {
    expect(read('sort=cheapest&tat=soon&page=0')).toEqual(EMPTY_SEARCH);
    expect(read('tat=-2&page=1.5')).toEqual(EMPTY_SEARCH);
    expect(read('tat=999').tat).toBe('');
  });

  it('writes only what differs from the defaults, and round-trips', () => {
    const state = { q: 'salt spray', city: 'Navi Mumbai', discipline: '', tat: '5', sort: 'distance', page: 3 } as const;
    const href = searchHref(state);
    expect(href).toBe('/search?q=salt+spray&city=Navi+Mumbai&tat=5&sort=distance&page=3');
    expect(read(href.split('?')[1])).toEqual(state);
    expect(searchHref({ q: '  lead paint ' })).toBe('/search?q=lead+paint');
  });

  it('goes back to page 1 when a filter or the sort changes', () => {
    const state = { ...EMPTY_SEARCH, q: 'cod', page: 4 };
    expect(withChange(state, { sort: 'tat' })).toEqual({ ...state, sort: 'tat', page: 1 });
    expect(withChange(state, { city: 'Chennai' }).page).toBe(1);
  });

  it('builds a query the contract accepts', () => {
    const query = toSearchQuery(read('q=tensile&city=Pune&tat=2&sort=tat&page=2'));
    expect(query).toEqual({ q: 'tensile', city: 'Pune', discipline: undefined, maxTatDays: 2, sort: 'tat', page: 2, pageSize: 20 });
    expect(searchLabsQuerySchema.safeParse(query).success).toBe(true);
    expect(searchLabsQuerySchema.safeParse(toSearchQuery(EMPTY_SEARCH)).success).toBe(true);
    expect(toSearchQuery(EMPTY_SEARCH).q).toBeUndefined();
  });

  it('searches the first booked test for "see other labs"', () => {
    expect(alternativesHref([{ parameter: 'Tensile strength, yield stress' }, { parameter: 'Bend test' }])).toBe(
      '/search?q=Tensile+strength',
    );
    expect(alternativesHref([])).toBe('/search');
  });
});
