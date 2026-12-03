import { describe, expect, it } from 'vitest';
import { BOOKING_STATUSES, type AdminOverview } from '@/contract';
import {
  STAGE_GROUPS,
  STATUS_FILTERS,
  bookingsHref,
  exceptionReasons,
  followUps,
  overviewTiles,
  readStatusFilter,
  replyTimerTone,
} from './overview';

const COUNTS: AdminOverview['counts'] = {
  awaitingReply: 3,
  awaitingPayment: 1,
  sampleOnItsWay: 4,
  inTesting: 2,
  reportsReleased: 7,
  exceptions: 2,
  pendingLabApplications: 1,
  pendingRefunds: 0,
  openDisputes: 2,
};

describe('overview tiles', () => {
  it('shows one tile per stage, then the exceptions in red', () => {
    expect(overviewTiles(COUNTS).map((tile) => [tile.label, tile.value, tile.tone])).toEqual([
      ['Waiting on a lab or buyer reply', 3, 'default'],
      ['Awaiting payment', 1, 'default'],
      ['Sample on its way', 4, 'default'],
      ['In testing', 2, 'default'],
      ['Reports released', 7, 'default'],
      ['Exceptions', 2, 'bad'],
    ]);
    expect(overviewTiles({ ...COUNTS, exceptions: 0 }).at(-1)?.tone).toBe('default');
  });

  it('links each stage to the bookings list filtered to its statuses', () => {
    const tiles = overviewTiles(COUNTS);
    expect(tiles[0]!.href).toBe('/admin/bookings?status=REQUESTED%2CCOUNTERED');
    expect(tiles[2]!.href).toBe('/admin/bookings?status=PAID%2CSHIPPED%2CAWAITING_DROP%2CDEVIATION_PENDING');
    expect(tiles.at(-1)!.href).toBeNull();
  });

  it('covers every working status exactly once, and no exit status', () => {
    const covered = STAGE_GROUPS.flatMap((group) => [...group.statuses]);
    expect(new Set(covered).size).toBe(covered.length);
    expect(covered.sort()).toEqual(BOOKING_STATUSES.slice(0, 11).slice().sort());
  });
});

describe('follow-ups', () => {
  it('lists only what is waiting, with singular and plural wording', () => {
    expect(followUps(COUNTS)).toEqual([
      { label: 'open disputes', count: 2, href: '/admin/disputes' },
      { label: 'lab application to review', count: 1, href: '/admin/applications' },
    ]);
    expect(followUps({ ...COUNTS, openDisputes: 0, pendingLabApplications: 0, pendingRefunds: 1 })).toEqual([
      { label: 'refund to process', count: 1, href: '/admin/refunds' },
    ]);
  });
});

describe('exception reasons', () => {
  it('names the dispute, every flag and a pending refund', () => {
    expect(exceptionReasons({ status: 'DISPUTED', flags: [], refund: null })).toEqual(['Disputed']);
    expect(
      exceptionReasons({ status: 'PAID', flags: ['not_dispatched', 'accreditation'], refund: { amountPaise: 100, status: 'pending' } }),
    ).toEqual(['Sample not sent', 'Lab accreditation changed', 'Refund pending']);
    expect(exceptionReasons({ status: 'CANCELLED', flags: [], refund: { amountPaise: 100, status: 'processed' } })).toEqual([]);
  });
});

describe('reply timers', () => {
  const now = Date.parse('2026-12-03T10:00:00+05:30');
  it('turns red under two hours and when overdue', () => {
    expect(replyTimerTone('2026-12-03T12:30:00+05:30', now)).toBe('info');
    expect(replyTimerTone('2026-12-03T11:59:00+05:30', now)).toBe('bad');
    expect(replyTimerTone('2026-12-03T09:00:00+05:30', now)).toBe('bad');
    expect(replyTimerTone(null, now)).toBe('info');
  });
});

describe('status filter', () => {
  it('offers all, the stages and every status', () => {
    expect(STATUS_FILTERS[0]).toEqual({ value: '', label: 'All statuses' });
    expect(STATUS_FILTERS).toHaveLength(1 + 3 + BOOKING_STATUSES.length);
    expect(new Set(STATUS_FILTERS.map((filter) => filter.value)).size).toBe(STATUS_FILTERS.length);
    // Every stage tile links to a filter the select offers.
    for (const tile of overviewTiles(COUNTS)) {
      if (tile.href) expect(readStatusFilter(new URL(tile.href, 'http://x').searchParams.get('status'))).not.toBe('');
    }
  });

  it('reads only known filters from the address', () => {
    expect(readStatusFilter('PAID')).toBe('PAID');
    expect(readStatusFilter('REQUESTED,COUNTERED')).toBe('REQUESTED,COUNTERED');
    expect(readStatusFilter('PAID,BOGUS')).toBe('');
    expect(readStatusFilter(null)).toBe('');
  });

  it('builds the list address without empty filters or page 1', () => {
    expect(bookingsHref({})).toBe('/admin/bookings');
    expect(bookingsHref({ q: '  ', status: '', page: 1 })).toBe('/admin/bookings');
    expect(bookingsHref({ q: 'HT-26', status: 'PAID', page: 3 })).toBe('/admin/bookings?q=HT-26&status=PAID&page=3');
  });
});
