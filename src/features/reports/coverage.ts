/**
 * Which samples a booking's report PDFs cover (contract `report.ts`): a report with
 * `sampleId: null` covers every sample, otherwise it covers its one sample. The booking can be
 * released once every sample is covered by a live report (a draft before release, the released
 * version after). Superseded versions cover nothing.
 */
import type { BookingAction, Report, ReportStatus, Sample } from '@/contract';

type ReportLike = Pick<Report, 'id' | 'sampleId' | 'status' | 'version' | 'ulr'>;

const LIVE: readonly ReportStatus[] = ['draft', 'released'];

export interface SampleCoverage<R extends ReportLike = ReportLike> {
  sample: Sample;
  /** The live report covering this sample, or null. */
  report: R | null;
}

export interface Coverage<R extends ReportLike = ReportLike> {
  bySample: SampleCoverage<R>[];
  /** The live report covering the whole booking, if any. */
  whole: R | null;
  uncovered: Sample[];
  /** Every sample is covered. */
  complete: boolean;
}

export function reportCoverage<R extends ReportLike>(samples: readonly Sample[], reports: readonly R[]): Coverage<R> {
  const live = reports.filter((report) => LIVE.includes(report.status));
  const whole = live.find((report) => report.sampleId === null) ?? null;
  const bySample = [...samples]
    .sort((a, b) => a.seq - b.seq)
    .map((sample) => ({ sample, report: live.find((report) => report.sampleId === sample.id) ?? whole }));
  const uncovered = bySample.filter((entry) => entry.report === null).map((entry) => entry.sample);
  return { bySample, whole, uncovered, complete: samples.length > 0 && uncovered.length === 0 };
}

/**
 * Whether the lab may release: the API's `uncoveredSampleIds` when it sent them (lab and admin),
 * otherwise the coverage worked out here.
 */
export function canRelease(booking: {
  samples: readonly Sample[];
  reports: readonly ReportLike[];
  uncoveredSampleIds?: readonly string[];
  allowedActions: readonly BookingAction[];
}): boolean {
  if (!booking.allowedActions.includes('release_report')) return false;
  if (booking.uncoveredSampleIds) return booking.uncoveredSampleIds.length === 0;
  return reportCoverage(booking.samples, booking.reports).complete;
}

/** "All samples" or the covered sample's reference. */
export function coverageLabel(report: Pick<Report, 'sampleRef'>): string {
  return report.sampleRef ?? 'All samples';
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
 * The booking's reports as one group per PDF coverage, each with its versions newest first.
 * Groups covering the whole booking come first, then per-sample groups in the order the API sent them.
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

/** The released (current) reports, one per coverage. */
export function currentReleased<R extends Pick<Report, 'status'>>(reports: readonly R[]): R[] {
  return reports.filter((report) => report.status === 'released');
}
