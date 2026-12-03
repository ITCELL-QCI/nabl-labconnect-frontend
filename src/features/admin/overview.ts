/**
 * The admin's overview and bookings list: the stage tiles, the follow-ups, why a booking is an
 * exception, reply timer urgency, and the status filter. Pure, so it is unit tested without a browser.
 */
import { BOOKING_STATUSES, type AdminOverview, type BookingListItem, type BookingStatus } from '@/contract';
import { BOOKING_STATUS_META } from '@/components/booking';
import { FLAG_LABEL } from '@/features/booking/labels';
import { type DateInput } from '@/lib/format';

type Counts = AdminOverview['counts'];

/** The booking stages the overview counts, each with the statuses it covers (the contract's `counts`). */
export const STAGE_GROUPS = [
  { key: 'awaitingReply', label: 'Waiting on a lab or buyer reply', statuses: ['REQUESTED', 'COUNTERED'] },
  { key: 'awaitingPayment', label: 'Awaiting payment', statuses: ['ACCEPTED'] },
  { key: 'sampleOnItsWay', label: 'Sample on its way', statuses: ['PAID', 'SHIPPED', 'AWAITING_DROP', 'DEVIATION_PENDING'] },
  { key: 'inTesting', label: 'In testing', statuses: ['IN_TESTING'] },
  { key: 'reportsReleased', label: 'Reports released', statuses: ['RELEASED', 'DISPUTED', 'CLOSED'] },
] as const satisfies readonly { key: keyof Counts; label: string; statuses: readonly BookingStatus[] }[];

export interface OverviewTile {
  label: string;
  value: number;
  tone: 'default' | 'bad';
  /** The bookings list filtered to this stage; none for the exceptions tile, listed on the page. */
  href: string | null;
}

/** The overview's stat tiles: one per stage, then the exceptions (red when there are any). */
export function overviewTiles(counts: Counts): OverviewTile[] {
  return [
    ...STAGE_GROUPS.map((group) => ({
      label: group.label,
      value: counts[group.key],
      tone: 'default' as const,
      href: bookingsHref({ status: group.statuses.join(',') }),
    })),
    { label: 'Exceptions', value: counts.exceptions, tone: counts.exceptions > 0 ? 'bad' : 'default', href: null },
  ];
}

export interface FollowUp {
  label: string;
  count: number;
  href: string;
}

/** Work waiting outside the booking stages: applications, refunds and disputes. Only those with something waiting. */
export function followUps(counts: Counts): FollowUp[] {
  const all: FollowUp[] = [
    { label: counts.openDisputes === 1 ? 'open dispute' : 'open disputes', count: counts.openDisputes, href: '/admin/disputes' },
    { label: counts.pendingRefunds === 1 ? 'refund to process' : 'refunds to process', count: counts.pendingRefunds, href: '/admin/refunds' },
    {
      label: counts.pendingLabApplications === 1 ? 'lab application to review' : 'lab applications to review',
      count: counts.pendingLabApplications,
      href: '/admin/applications',
    },
  ];
  return all.filter((item) => item.count > 0);
}

/** Why a booking is among the exceptions, in words: "Disputed", "Sample not sent", "Refund pending". */
export function exceptionReasons(item: Pick<BookingListItem, 'status' | 'flags' | 'refund'>): string[] {
  const reasons: string[] = [];
  if (item.status === 'DISPUTED') reasons.push('Disputed');
  for (const flag of item.flags) reasons.push(FLAG_LABEL[flag]);
  if (item.refund?.status === 'pending') reasons.push('Refund pending');
  return reasons;
}

const TWO_HOURS = 2 * 3_600_000;

/** A reply timer turns red when less than two hours are left (or the time has passed), as in the prototype. */
export function replyTimerTone(respondBy: DateInput, now: number): 'bad' | 'info' {
  const end = new Date(respondBy ?? Number.NaN).getTime();
  if (Number.isNaN(end)) return 'info';
  return end - now < TWO_HOURS ? 'bad' : 'info';
}

/* ---------- the bookings list's status filter ---------- */

export interface StatusFilter {
  /** The `status` query value: one status or several, comma-separated. Empty for all. */
  value: string;
  label: string;
}

/** "All", the overview's stages of more than one status, then every single status. */
export const STATUS_FILTERS: readonly StatusFilter[] = [
  { value: '', label: 'All statuses' },
  ...STAGE_GROUPS.filter((group) => group.statuses.length > 1).map((group) => ({
    value: group.statuses.join(','),
    label: group.label,
  })),
  ...BOOKING_STATUSES.map((status) => ({ value: status, label: BOOKING_STATUS_META[status].label })),
];

/** The status filter named in the address, if it is one of `STATUS_FILTERS`; otherwise all. */
export function readStatusFilter(param: string | null): string {
  const value = param ?? '';
  return STATUS_FILTERS.some((filter) => filter.value === value) ? value : '';
}

/** `/admin/bookings` with the given filters; empty ones and page 1 are left out. */
export function bookingsHref(filters: { q?: string; status?: string; page?: number }): string {
  const query = new URLSearchParams();
  if (filters.q?.trim()) query.set('q', filters.q.trim());
  if (filters.status) query.set('status', filters.status);
  if (filters.page && filters.page > 1) query.set('page', String(filters.page));
  const text = query.toString();
  return text ? `/admin/bookings?${text}` : '/admin/bookings';
}
