import { describe, expect, it } from 'vitest';
import { certChip } from './cert';

const lab = { nablCertNo: 'TC-7781', validTo: '2027-08-14', accreditationStatus: 'active' } as const;

describe('certChip', () => {
  it('is gold while the certificate is valid for 60 days or more', () => {
    expect(certChip(lab, '2026-12-03')).toEqual({ tone: 'gold', label: 'NABL TC-7781', seal: true });
    expect(certChip(lab, '2027-06-15').tone).toBe('gold');
  });

  it('warns with the end date inside the last 60 days, the last day included', () => {
    expect(certChip(lab, '2027-06-16')).toEqual({ tone: 'warn', label: 'NABL TC-7781, expires 14 Aug 2027', seal: false });
    expect(certChip(lab, '2027-08-14').tone).toBe('warn');
  });

  it('is expired the day after validTo', () => {
    expect(certChip(lab, '2027-08-15')).toEqual({ tone: 'bad', label: 'NABL certificate expired', seal: false });
  });

  it('shows a suspended or withdrawn accreditation whatever the dates', () => {
    expect(certChip({ ...lab, accreditationStatus: 'suspended' }, '2026-12-03').label).toBe('NABL accreditation suspended');
    expect(certChip({ ...lab, accreditationStatus: 'withdrawn' }, '2026-12-03').label).toBe('NABL accreditation withdrawn');
  });
});
