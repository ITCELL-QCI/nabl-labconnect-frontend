import { describe, expect, it } from 'vitest';
import { certChip } from './cert';

const lab = { nablCertNo: 'TC-7781', validTo: '2027-08-14', accreditationStatus: 'active' } as const;

describe('certChip', () => {
  it('is gold while the certificate is valid for 60 days or more', () => {
    expect(certChip(lab, '2026-12-03')).toEqual({ tone: 'gold', label: 'NABL TC-7781', seal: true, info: false });
    expect(certChip(lab, '2027-06-15').tone).toBe('gold');
  });

  it('warns with the end date inside the last 60 days, the last day included', () => {
    expect(certChip(lab, '2027-06-16')).toEqual({ tone: 'warn', label: 'NABL TC-7781, expires 14 Aug 2027', seal: false, info: false });
    expect(certChip(lab, '2027-08-14').tone).toBe('warn');
  });

  it('is expired the day after validTo', () => {
    expect(certChip(lab, '2027-08-15')).toEqual({ tone: 'bad', label: 'NABL certificate expired', seal: false, info: false });
  });

  it('shows an approved extension instead of expired (NABL §2), with the info flag, until the extension itself ends', () => {
    const extended = { ...lab, extensionValidTo: '2027-10-31' } as const;
    // The day after the certificate expires, a current extension keeps the lab accredited.
    expect(certChip(extended, '2027-08-15')).toEqual({ tone: 'info', label: 'NABL extension till 31 Oct 2027', seal: false, info: true });
    // Once the extension has also passed, the lab reads as expired again.
    expect(certChip(extended, '2027-11-01')).toEqual({ tone: 'bad', label: 'NABL certificate expired', seal: false, info: false });
    // While the certificate is still valid, the extension is irrelevant.
    expect(certChip(extended, '2026-12-03').tone).toBe('gold');
  });

  it('shows a suspended or withdrawn accreditation whatever the dates', () => {
    expect(certChip({ ...lab, accreditationStatus: 'suspended' }, '2026-12-03').label).toBe('NABL accreditation suspended');
    expect(certChip({ ...lab, accreditationStatus: 'withdrawn' }, '2026-12-03').label).toBe('NABL accreditation withdrawn');
  });
});
