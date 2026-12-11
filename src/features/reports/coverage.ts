/**
 * Which samples a booking's report PDFs cover (contract `report.ts`): one report per sample. A
 * report with `sampleId: null` is an older one that covers every sample of its booking.
 * Only samples being tested (`in_testing`) take a new report; the lab releases the drafts of the
 * samples it chooses, and the booking is released with the last one. Superseded versions cover nothing.
 */
import type { BookingAction, Report, ReportStatus, Sample, SampleStatus } from '@/contract';

type ReportLike = Pick<Report, 'id' | 'sampleId' | 'status' | 'version' | 'ulr'>;
type SampleLike = Pick<Sample, 'id' | 'seq' | 'sampleRef' | 'status'>;

const LIVE: readonly ReportStatus[] = ['draft', 'released'];

/** Samples that get a report: being tested, or already released. */
const REPORTED: readonly SampleStatus[] = ['in_testing', 'released'];

export interface SampleCoverage<S extends SampleLike = Sample, R extends ReportLike = ReportLike> {
  sample: S;
  /** The live report covering this sample, or null. */
  report: R | null;
}

export interface Coverage<S extends SampleLike = Sample, R extends ReportLike = ReportLike> {
  /** Every sample, in order. */
  bySample: SampleCoverage<S, R>[];
  /** Samples being tested that have no report yet. */
  uncovered: S[];
  /** Samples being tested whose draft report is ready to release. */
  releasable: S[];
  /** There are samples being tested and every one has a report. */
  complete: boolean;
}

export function reportCoverage<S extends SampleLike, R extends ReportLike>(samples: readonly S[], reports: readonly R[]): Coverage<S, R> {
  const live = reports.filter((report) => LIVE.includes(report.status));
  const whole = live.find((report) => report.sampleId === null) ?? null;
  const bySample = [...samples]
    .sort((a, b) => a.seq - b.seq)
    .map((sample) => ({
      sample,
      report: REPORTED.includes(sample.status) ? (live.find((report) => report.sampleId === sample.id) ?? whole) : null,
    }));
  const testing = bySample.filter((entry) => entry.sample.status === 'in_testing');
  const uncovered = testing.filter((entry) => entry.report === null).map((entry) => entry.sample);
  const releasable = testing.filter((entry) => entry.report?.status === 'draft').map((entry) => entry.sample);
  return { bySample, uncovered, releasable, complete: testing.length > 0 && uncovered.length === 0 };
}

/** Whether the lab may release some samples now: the API allows it and at least one draft is waiting. */
export function canRelease(booking: {
  samples: readonly SampleLike[];
  reports: readonly ReportLike[];
  allowedActions: readonly BookingAction[];
}): boolean {
  const allowed = booking.allowedActions.includes('release_samples') || booking.allowedActions.includes('release_report');
  return allowed && reportCoverage(booking.samples, booking.reports).releasable.length > 0;
}

/** Whether releasing `sampleIds` releases the booking: no sample would be left in testing. */
export function releasesBooking(booking: { samples: readonly SampleLike[] }, sampleIds: readonly string[]): boolean {
  const chosen = new Set(sampleIds);
  const testing = booking.samples.filter((sample) => sample.status === 'in_testing');
  return testing.length > 0 && testing.every((sample) => chosen.has(sample.id));
}

/** "All samples" or the covered sample's reference. */
export function coverageLabel(report: Pick<Report, 'sampleRef'>): string {
  return report.sampleRef ?? 'All samples';
}

/** "LS-24811-S2 · TMT bars", or "All samples" for an older whole-booking report. */
export function reportSampleLabel(
  report: Pick<Report, 'sampleId' | 'sampleRef'>,
  samples: readonly Pick<Sample, 'id' | 'name'>[],
): string {
  const sample = report.sampleId ? samples.find((entry) => entry.id === report.sampleId) : undefined;
  return sample ? `${coverageLabel(report)} · ${sample.name}` : coverageLabel(report);
}

export interface ReportGroup<R extends Pick<Report, 'sampleId' | 'version' | 'status'>> {
  /** `all` or the sample id. */
  key: string;
  /** Newest version first. */
  versions: R[];
  /** The version that counts now (draft or released); null when every version is superseded. */
  current: R | null;
}

/**
 * The booking's reports as one group per sample, each with its versions newest first.
 * An older whole-booking group comes first, then per-sample groups in the order the API sent them.
 */
export function groupReports<R extends Pick<Report, 'sampleId' | 'version' | 'status'>>(reports: readonly R[]): ReportGroup<R>[] {
  const groups = new Map<string, R[]>();
  for (const report of reports) {
    const key = report.sampleId ?? 'all';
    groups.set(key, [...(groups.get(key) ?? []), report]);
  }
  return [...groups.entries()]
    .map(([key, versions]) => {
      const sorted = [...versions].sort((a, b) => b.version - a.version);
      return { key, versions: sorted, current: sorted.find((report) => LIVE.includes(report.status)) ?? null };
    })
    .sort((a, b) => (a.key === 'all' ? -1 : b.key === 'all' ? 1 : 0));
}

/** The released (current) reports, one per sample. */
export function currentReleased<R extends Pick<Report, 'status'>>(reports: readonly R[]): R[] {
  return reports.filter((report) => report.status === 'released');
}
