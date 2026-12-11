/** Pure rules of the lab page: which banner to show, the selection, and the links that carry it. */
import type { BannerTone } from '@/components/ui';
import { CERT_EXPIRY_WARNING_DAYS } from '@/components/lab';
import { MAX_LINES_PER_BOOKING, type LabDetail, type PublicTest } from '@/contract';
import { daysBetween, formatDate } from '@/lib/format';

export interface LabBanner {
  tone: BannerTone;
  title?: string;
  text: string;
}

type BannerInput = Pick<LabDetail, 'accreditationStatus' | 'acceptingBookings' | 'bookable' | 'validTo'> & {
  /** Approved accreditation extension end date (NABL §2), or null/absent. */
  extensionValidTo?: string | null;
};

/** The status banner under the lab's header, or null when there is nothing to say. `today` is `YYYY-MM-DD`. */
export function labBanner(lab: BannerInput, today: string): LabBanner | null {
  if (lab.accreditationStatus === 'suspended') {
    return {
      tone: 'bad',
      title: 'Bookings paused.',
      text: 'NABL has suspended this lab’s accreditation. It is shown so you can check past reports.',
    };
  }
  if (lab.accreditationStatus === 'withdrawn') {
    return {
      tone: 'bad',
      title: 'Bookings closed.',
      text: 'This lab’s NABL accreditation has been withdrawn. It is shown so you can check past reports.',
    };
  }
  const daysLeft = daysBetween(today, lab.validTo);
  if (daysLeft < 0) {
    // An approved extension (NABL §2) keeps the lab bookable past the certificate expiry.
    const ext = lab.extensionValidTo ?? null;
    if (ext !== null && daysBetween(today, ext) >= 0) {
      return {
        tone: 'info',
        title: 'Operating under an accreditation extension.',
        text: `The lab’s NABL certificate expired on ${formatDate(lab.validTo)}, but it has an approved extension valid until ${formatDate(ext)}. It stays bookable during this period.`,
      };
    }
    return {
      tone: 'bad',
      title: 'Bookings paused.',
      text: `The lab’s NABL certificate expired on ${formatDate(lab.validTo)}.`,
    };
  }
  if (!lab.acceptingBookings) {
    return { tone: 'warn', title: 'Not taking new bookings right now.', text: 'The lab has paused new requests.' };
  }
  if (!lab.bookable) {
    return {
      tone: 'info',
      title: 'Not bookable yet.',
      text: 'This lab has not published a price for any of its tests.',
    };
  }
  if (daysLeft < CERT_EXPIRY_WARNING_DAYS) {
    return {
      tone: 'warn',
      text: `The NABL certificate expires on ${formatDate(lab.validTo)}. Bookings for later dates may be affected.`,
    };
  }
  return null;
}

/** The tests under each product (their NABL 120 product once classified), products in the order they first appear. */
export function groupByProduct<T extends Pick<PublicTest, 'product'>>(tests: readonly T[]): [product: string, tests: T[]][] {
  const groups = new Map<string, T[]>();
  for (const test of tests) {
    const group = groups.get(test.product);
    if (group) group.push(test);
    else groups.set(test.product, [test]);
  }
  return [...groups];
}

/** Test ids from the `tests` address parameter: comma-separated, each once, at most what one booking may hold. */
export function parseTestIds(param: string | null | undefined): string[] {
  const ids = (param ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return [...new Set(ids)].slice(0, MAX_LINES_PER_BOOKING);
}

/** The lab's tests among `ids`, in the lab's own order. Ids of other labs or removed tests are dropped. */
export function selectedTests(tests: readonly PublicTest[], ids: readonly string[]): PublicTest[] {
  const wanted = new Set(ids);
  return tests.filter((test) => wanted.has(test.id));
}

export interface SelectionSummary {
  count: number;
  /** Sum of the priced tests for one sample. */
  perSamplePaise: number;
  /** How many chosen tests are "price on request". */
  unpricedCount: number;
}

export function summariseSelection(tests: readonly Pick<PublicTest, 'pricePaise'>[]): SelectionSummary {
  return {
    count: tests.length,
    perSamplePaise: tests.reduce((sum, test) => sum + (test.pricePaise ?? 0), 0),
    unpricedCount: tests.filter((test) => test.pricePaise === null).length,
  };
}

export function labHref(labId: string, testIds: readonly string[] = []): string {
  return testIds.length ? `/labs/${labId}?tests=${testIds.join(',')}` : `/labs/${labId}`;
}

export function bookHref(labId: string, testIds: readonly string[]): string {
  return `/labs/${labId}/book?tests=${testIds.join(',')}`;
}
