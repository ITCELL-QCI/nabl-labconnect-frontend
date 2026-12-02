import { describe, expect, it } from 'vitest';
import { createLabApplicationBodySchema, type LabBasics } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import { LAB_APPLICATION_DEFAULTS, labApplicationResolver, toLabApplicationBody, type LabApplicationFormValues } from './forms';

const pdf = new File(['%PDF-1.4'], 'application.pdf', { type: 'application/pdf' });

const filled: LabApplicationFormValues = {
  labName: 'Bharat Test House',
  nablCertNo: 'TC-6120',
  validFrom: '2025-04-13',
  validTo: '2027-04-12',
  address: 'EP-21, Sector V, Salt Lake',
  city: 'Kolkata',
  pincode: '700091',
  contactName: 'S. Banerjee',
  email: 'quality@bharattest.in',
  phone: '033-4000 1234',
  gstin: '19aabcb1234c1z8',
  applicationForm: pdf,
  documents: [],
};

describe('lab application form', () => {
  it('validates the typed fields with the contract and builds the body once files are uploaded', async () => {
    const { values, errors } = await resolve(labApplicationResolver, filled);
    expect(errors).toEqual({});
    expect(values).toMatchObject({ labName: 'Bharat Test House', gstin: '19AABCB1234C1Z8', phone: '03340001234' });
    const id = '0b8f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a11';
    const body = toLabApplicationBody(values as LabBasics, id, [id]);
    expect(createLabApplicationBodySchema.safeParse(body).success).toBe(true);
    expect(body).toMatchObject({ applicationFormFileId: id, documentFileIds: [id] });
  });

  it('needs the filled application PDF', async () => {
    const { errors } = await resolve(labApplicationResolver, { ...filled, applicationForm: null });
    expect(message(errors, 'applicationForm')).toBe('Attach the filled application PDF');
    expect(Object.keys(errors)).toEqual(['applicationForm']);
  });

  it('shows field messages together with the missing file', async () => {
    const { errors } = await resolve(labApplicationResolver, LAB_APPLICATION_DEFAULTS);
    for (const path of ['labName', 'nablCertNo', 'validFrom', 'validTo', 'address', 'city', 'contactName', 'email']) {
      expect(message(errors, path), path).toBe('Required');
    }
    expect(message(errors, 'pincode')).toBe('Expected a 6-digit PIN code');
    expect(message(errors, 'applicationForm')).toBe('Attach the filled application PDF');
  });

  it('refuses a certificate that ends before it starts', async () => {
    const { errors } = await resolve(labApplicationResolver, { ...filled, validFrom: '2027-04-12', validTo: '2025-04-13' });
    expect(message(errors, 'validTo')).toBe('validTo must not be before validFrom');
  });
});
