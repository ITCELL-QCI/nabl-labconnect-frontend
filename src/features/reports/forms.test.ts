import { describe, expect, it } from 'vitest';
import { MAX_SHARE_LINK_DAYS } from '@/contract';
import { messageAt, resolve } from '@/lib/form-testing';
import {
  SHARE_LINK_DEFAULTS,
  UPLOAD_REPORT_DEFAULTS,
  amendReportResolver,
  shareLinkResolver,
  shareUrl,
  uploadReportResolver,
} from './forms';

const pdf = new File(['%PDF-1.4'], 'report.pdf', { type: 'application/pdf' });
const SAMPLE = '00000000-0000-4000-8000-000000000002';

describe('upload report form', () => {
  const filled = {
    ...UPLOAD_REPORT_DEFAULTS,
    confirmedCode: 'ls-24811',
    sampleId: SAMPLE,
    ulr: ' tc778126000041f ',
    reportNumber: 'LAB/2026/0041',
    file: pdf,
  };

  it('is for one sample and normalises code and ULR', async () => {
    const { values, errors } = await resolve(uploadReportResolver, filled);
    expect(errors).toEqual({});
    expect(values).toEqual({ confirmedCode: 'LS-24811', sampleId: SAMPLE, ulr: 'TC778126000041F', reportNumber: 'LAB/2026/0041' });
  });

  it('needs the lab’s report number', async () => {
    const { errors } = await resolve(uploadReportResolver, { ...filled, reportNumber: '' });
    expect(messageAt(errors, 'reportNumber')).toBeTruthy();
  });

  it('needs the sample', async () => {
    const { errors } = await resolve(uploadReportResolver, { ...filled, sampleId: '' });
    expect(messageAt(errors, 'sampleId')).toBeTruthy();
  });

  it('needs the PDF and a ULR of the right shape', async () => {
    const { errors } = await resolve(uploadReportResolver, { ...filled, file: null, ulr: 'TC 1' });
    expect(messageAt(errors, 'file')).toBe('Choose the signed report PDF');
    expect(messageAt(errors, 'ulr')).toBe('Expected 6 to 40 letters and digits');
  });
});

describe('amend report form', () => {
  it('needs a reason and the corrected PDF', async () => {
    const { errors } = await resolve(amendReportResolver, { reportId: 'r', reason: ' ', file: null });
    expect(messageAt(errors, 'reason')).toBe('Required');
    expect(messageAt(errors, 'file')).toBe('Choose the signed report PDF');
    const ok = await resolve(amendReportResolver, { reportId: 'r', reason: 'Typing error in elongation', file: pdf });
    expect(ok.errors).toEqual({});
    expect(ok.values).toEqual({ reason: 'Typing error in elongation' });
  });
});

describe('share link form', () => {
  it('defaults to the contract’s validity and keeps to its limit', async () => {
    expect((await resolve(shareLinkResolver, SHARE_LINK_DEFAULTS)).values).toEqual({ expiresInDays: 30 });
    const { errors } = await resolve(shareLinkResolver, { expiresInDays: String(MAX_SHARE_LINK_DAYS + 1) });
    expect(messageAt(errors, 'expiresInDays')).toBe(`Must be ${MAX_SHARE_LINK_DAYS} or less`);
  });

  it('builds the page address of a token', () => {
    expect(shareUrl('http://localhost:3100/', 'abc_DEF-123')).toBe('http://localhost:3100/shared/abc_DEF-123');
  });
});
