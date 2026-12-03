import { describe, expect, it } from 'vitest';
import { createAdminLabBodySchema } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import { CREATE_LAB_DEFAULTS, createLabResolver, type CreateLabFormValues } from './forms';

const filled: CreateLabFormValues = {
  labName: 'Bharat Test House',
  nablCertNo: 'TC-6120',
  validFrom: '2025-04-13',
  validTo: '2027-04-12',
  address: 'EP-21, Sector V, Salt Lake',
  city: 'Kolkata',
  pincode: ' 700091 ',
  contactName: 'S. Banerjee',
  email: ' quality@bharattest.in ',
  phone: '033-4000 1234',
  gstin: '19aabcb1234c1z8',
};

describe('create lab form', () => {
  it('builds the contract body from the typed fields', async () => {
    const { values, errors } = await resolve(createLabResolver, filled);
    expect(errors).toEqual({});
    expect(values).toMatchObject({ pincode: '700091', email: 'quality@bharattest.in', phone: '03340001234', gstin: '19AABCB1234C1Z8' });
    expect(createAdminLabBodySchema.safeParse(values).success).toBe(true);
    expect(values).not.toHaveProperty('applicationForm');
  });

  it('shows a message for every empty field', async () => {
    const { errors } = await resolve(createLabResolver, CREATE_LAB_DEFAULTS);
    for (const path of ['labName', 'nablCertNo', 'validFrom', 'validTo', 'address', 'city', 'contactName', 'email']) {
      expect(message(errors, path), path).toBe('Required');
    }
    expect(message(errors, 'pincode')).toBe('Expected a 6-digit PIN code');
  });

  it('refuses a certificate that ends before it starts', async () => {
    const { errors } = await resolve(createLabResolver, { ...filled, validFrom: '2027-04-12', validTo: '2025-04-13' });
    expect(message(errors, 'validTo')).toBe('validTo must not be before validFrom');
  });
});
