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
    confirmedBatchNo: 'HT-2611-07',
    ulr: ' tc778126000041f ',
    file: pdf,
  };

  it('covers all samples by default and normalises code and ULR', async () => {
    const { values, errors } = await resolve(uploadReportResolver, filled);
    expect(errors).toEqual({});
    expect(values).toEqual({
      confirmedCode: 'LS-24811',
      confirmedBatchNo: 'HT-2611-07',
      sampleId: null,
      ulr: 'TC778126000041F',
    });
  });

  it('covers one sample when one is chosen', async () => {
    const { values } = await resolve(uploadReportResolver, { ...filled, sampleId: SAMPLE });
    expect(values).toMatchObject({ sampleId: SAMPLE });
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
