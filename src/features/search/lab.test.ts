import { describe, expect, it } from 'vitest';
import type { PublicTest } from '@/contract';
import { bookHref, groupByProduct, labBanner, labHref, parseTestIds, selectedTests, summariseSelection } from './lab';

const TODAY = '2026-12-01';
const lab = { accreditationStatus: 'active', acceptingBookings: true, bookable: true, validTo: '2027-08-14' } as const;

function test(id: string, pricePaise: number | null): PublicTest {
  return {
    id,
    discipline: 'Mechanical',
    product: 'Steel bars',
    parameter: `Test ${id}`,
    method: 'IS 1608',
    range: null,
    pricePaise,
    tatDays: 3,
    minQty: null,
    sampleConditions: null,
    isAccredited: true,
  };
}

describe('lab page banner', () => {
  it('shows nothing for a bookable lab with a long-valid certificate', () => {
    expect(labBanner(lab, TODAY)).toBeNull();
  });

  it('says bookings are paused when accreditation is suspended, whatever else is true', () => {
    const banner = labBanner({ ...lab, accreditationStatus: 'suspended', bookable: false, acceptingBookings: false }, TODAY);
    expect(banner).toMatchObject({ tone: 'bad', title: 'Bookings paused.' });
    expect(banner?.text).toContain('suspended');
  });

  it('covers withdrawn accreditation and an expired certificate', () => {
    expect(labBanner({ ...lab, accreditationStatus: 'withdrawn', bookable: false }, TODAY)?.tone).toBe('bad');
    expect(labBanner({ ...lab, validTo: '2026-11-30', bookable: false }, TODAY)?.text).toContain('expired on 30 Nov 2026');
  });

  it('shows an accreditation extension instead of expired while the extension is current (NABL §2)', () => {
    const expired = { ...lab, validTo: '2026-11-30' };
    const banner = labBanner({ ...expired, extensionValidTo: '2027-02-28' }, TODAY);
    expect(banner).toMatchObject({ tone: 'info', title: 'Operating under an accreditation extension.' });
    expect(banner?.text).toContain('30 Nov 2026');
    expect(banner?.text).toContain('28 Feb 2027');
    // An extension that has itself passed falls back to the expired banner.
    expect(labBanner({ ...expired, bookable: false, extensionValidTo: '2026-11-30' }, TODAY)?.tone).toBe('bad');
  });

  it('says so when the lab paused new requests', () => {
    expect(labBanner({ ...lab, acceptingBookings: false, bookable: false }, TODAY)).toMatchObject({
      tone: 'warn',
      title: 'Not taking new bookings right now.',
    });
  });

  it('explains a lab that has no priced test', () => {
    expect(labBanner({ ...lab, bookable: false }, TODAY)?.title).toBe('Not bookable yet.');
  });

  it('warns when the certificate ends within 60 days', () => {
    expect(labBanner({ ...lab, validTo: '2027-01-10' }, TODAY)?.text).toContain('expires on 10 Jan 2027');
    expect(labBanner({ ...lab, validTo: '2027-01-30' }, TODAY)).toBeNull();
  });
});

describe('test selection', () => {
  const tests = [test('a', 85000), test('b', null), test('c', 120000)];

  it('reads ids from the address once each', () => {
    expect(parseTestIds('c, a,,a')).toEqual(['c', 'a']);
    expect(parseTestIds(null)).toEqual([]);
    expect(parseTestIds(Array.from({ length: 40 }, (_, i) => `t${i}`).join(','))).toHaveLength(30);
  });

  it('keeps only the lab’s own tests, in the lab’s order', () => {
    expect(selectedTests(tests, ['c', 'zz', 'a']).map((t) => t.id)).toEqual(['a', 'c']);
  });

  it('sums priced tests and counts the ones on request', () => {
    expect(summariseSelection(tests)).toEqual({ count: 3, perSamplePaise: 205000, unpricedCount: 1 });
    expect(summariseSelection([])).toEqual({ count: 0, perSamplePaise: 0, unpricedCount: 0 });
  });

  it('carries the selection in the links', () => {
    expect(bookHref('lab-1', ['a', 'c'])).toBe('/labs/lab-1/book?tests=a,c');
    expect(labHref('lab-1', ['a'])).toBe('/labs/lab-1?tests=a');
    expect(labHref('lab-1')).toBe('/labs/lab-1');
  });
});

describe('tests by product', () => {
  it('keeps the order in which products and tests first appear', () => {
    const tests = [
      { id: 'a', product: 'Cement' },
      { id: 'b', product: 'Reinforcement - Steel' },
      { id: 'c', product: 'Cement' },
    ];
    expect(groupByProduct(tests)).toEqual([
      ['Cement', [tests[0], tests[2]]],
      ['Reinforcement - Steel', [tests[1]]],
    ]);
    expect(groupByProduct([])).toEqual([]);
  });
});
