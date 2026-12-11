import { describe, expect, it } from 'vitest';
import type { SampleStatus } from '@/contract';
import {
  canRelease,
  coverageLabel,
  currentReleased,
  groupReports,
  releasesBooking,
  reportCoverage,
  reportSampleLabel,
} from './coverage';

const S1 = '00000000-0000-4000-8000-000000000001';
const S2 = '00000000-0000-4000-8000-000000000002';
const S3 = '00000000-0000-4000-8000-000000000003';
const sample = (id: string, seq: number, status: SampleStatus = 'in_testing') => ({
  id,
  seq,
  sampleRef: `LS-24811-S${seq}`,
  name: `Sample ${seq}`,
  status,
});
const samples = [sample(S2, 2), sample(S1, 1), sample(S3, 3)];

const report = (id: string, sampleId: string | null, status: 'draft' | 'released' | 'superseded', version = 1) => ({
  id,
  sampleId,
  status,
  version,
  ulr: 'TC778126000041F',
});

describe('report coverage', () => {
  it('lists samples in order and none is covered without reports', () => {
    const coverage = reportCoverage(samples, []);
    expect(coverage.bySample.map((entry) => entry.sample.seq)).toEqual([1, 2, 3]);
    expect(coverage.uncovered).toHaveLength(3);
    expect(coverage.releasable).toEqual([]);
    expect(coverage.complete).toBe(false);
  });

  it('a draft covers its own sample and can be released', () => {
    const coverage = reportCoverage(samples, [report('a', S1, 'draft'), report('b', S3, 'draft')]);
    expect(coverage.uncovered.map((entry) => entry.sampleRef)).toEqual(['LS-24811-S2']);
    expect(coverage.releasable.map((entry) => entry.id)).toEqual([S1, S3]);
    expect(coverage.complete).toBe(false);
  });

  it('ignores samples that are not tested, and released samples need nothing more', () => {
    const mixed = [sample(S1, 1, 'released'), sample(S2, 2, 'intake_rejected'), sample(S3, 3)];
    const coverage = reportCoverage(mixed, [report('a', S1, 'released'), report('c', S3, 'draft')]);
    expect(coverage.bySample.map((entry) => entry.report?.id ?? null)).toEqual(['a', null, 'c']);
    expect(coverage.uncovered).toEqual([]);
    expect(coverage.releasable.map((entry) => entry.id)).toEqual([S3]);
    expect(coverage.complete).toBe(true);
  });

  it('an older whole-booking report covers every sample; a superseded version covers nothing', () => {
    expect(reportCoverage(samples, [report('w', null, 'draft')]).complete).toBe(true);
    const coverage = reportCoverage(samples, [report('old', S1, 'superseded'), report('new', S2, 'released', 2)]);
    expect(coverage.uncovered.map((entry) => entry.id)).toEqual([S1, S3]);
  });
});

describe('release', () => {
  const base = { samples, reports: [report('a', S1, 'draft')], allowedActions: ['release_samples' as const] };

  it('needs the allowed action and a draft to release', () => {
    expect(canRelease(base)).toBe(true);
    expect(canRelease({ ...base, allowedActions: ['release_report' as const] })).toBe(true);
    expect(canRelease({ ...base, allowedActions: [] })).toBe(false);
    expect(canRelease({ ...base, reports: [] })).toBe(false);
  });

  it('releases the booking only when no sample is left in testing', () => {
    expect(releasesBooking({ samples }, [S1, S2])).toBe(false);
    expect(releasesBooking({ samples }, [S1, S2, S3])).toBe(true);
    expect(releasesBooking({ samples: [sample(S1, 1, 'released'), sample(S2, 2)] }, [S2])).toBe(true);
  });
});

describe('grouping and labels', () => {
  it('puts an older whole-booking PDF first and versions newest first, marking the current one', () => {
    const groups = groupReports([
      report('s1', S1, 'released'),
      report('w1', null, 'superseded', 1),
      report('w2', null, 'released', 2),
    ]);
    expect(groups.map((group) => group.key)).toEqual(['all', S1]);
    expect(groups[0]!.versions.map((r) => r.version)).toEqual([2, 1]);
    expect(groups[0]!.current?.id).toBe('w2');
  });

  it('names the coverage and finds the released versions', () => {
    expect(coverageLabel({ sampleRef: null })).toBe('All samples');
    expect(coverageLabel({ sampleRef: 'LS-24811-S2' })).toBe('LS-24811-S2');
    expect(reportSampleLabel({ sampleId: S2, sampleRef: 'LS-24811-S2' }, samples)).toBe('LS-24811-S2 · Sample 2');
    expect(reportSampleLabel({ sampleId: null, sampleRef: null }, samples)).toBe('All samples');
    expect(currentReleased([report('a', null, 'superseded'), report('b', null, 'released', 2)]).map((r) => r.id)).toEqual(['b']);
  });
});
