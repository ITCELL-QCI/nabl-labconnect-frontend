import { describe, expect, it } from 'vitest';
import type { Sample } from '@/contract';
import { canRelease, coverageLabel, currentReleased, groupReports, reportCoverage } from './coverage';

const S1 = '00000000-0000-4000-8000-000000000001';
const S2 = '00000000-0000-4000-8000-000000000002';
const S3 = '00000000-0000-4000-8000-000000000003';
const samples: Sample[] = [
  { id: S2, seq: 2, sampleRef: 'LS-24811-S2', labSampleId: null },
  { id: S1, seq: 1, sampleRef: 'LS-24811-S1', labSampleId: null },
  { id: S3, seq: 3, sampleRef: 'LS-24811-S3', labSampleId: null },
];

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
    expect(coverage.complete).toBe(false);
  });

  it('a whole-booking draft covers every sample', () => {
    const whole = report('w', null, 'draft');
    const coverage = reportCoverage(samples, [whole]);
    expect(coverage.whole).toBe(whole);
    expect(coverage.bySample.every((entry) => entry.report === whole)).toBe(true);
    expect(coverage.complete).toBe(true);
  });

  it('per-sample drafts cover only their own sample', () => {
    const coverage = reportCoverage(samples, [report('a', S1, 'draft'), report('b', S3, 'draft')]);
    expect(coverage.uncovered.map((sample) => sample.sampleRef)).toEqual(['LS-24811-S2']);
    expect(coverage.complete).toBe(false);
  });

  it('a superseded version covers nothing', () => {
    const coverage = reportCoverage(samples, [report('old', null, 'superseded'), report('new', S1, 'released', 2)]);
    expect(coverage.whole).toBeNull();
    expect(coverage.uncovered).toHaveLength(2);
  });
});

describe('canRelease', () => {
  const base = { samples, reports: [report('w', null, 'draft')], allowedActions: ['release_report' as const] };

  it('follows the API’s uncovered list when it is sent', () => {
    expect(canRelease({ ...base, uncoveredSampleIds: [] })).toBe(true);
    expect(canRelease({ ...base, uncoveredSampleIds: [S2] })).toBe(false);
  });

  it('works coverage out locally otherwise, and never without the allowed action', () => {
    expect(canRelease(base)).toBe(true);
    expect(canRelease({ ...base, allowedActions: [] })).toBe(false);
  });
});

describe('grouping', () => {
  it('puts the whole-booking PDF first and versions newest first, marking the current one', () => {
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
    expect(currentReleased([report('a', null, 'superseded'), report('b', null, 'released', 2)]).map((r) => r.id)).toEqual(['b']);
  });
});
