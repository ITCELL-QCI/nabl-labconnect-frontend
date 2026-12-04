import { describe, expect, it } from 'vitest';
import { signupDetailsSchema } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import { SIGNUP_DEFAULTS, codeResolver, emailStepResolver, signupResolver, toSignupBody, type SignupFormValues } from './forms';

const filled: SignupFormValues = {
  legalName: ' Apex Auto Components Pvt Ltd ',
  gstin: '27aaeca1234f1z5',
  name: 'Ramesh Kulkarni',
  email: 'ramesh@apexauto.in',
  phone: '98765 43210',
  site: { label: 'Chakan plant', address: 'Gat 12, Chakan MIDC', city: 'Pune', pincode: '410501', lat: '', lng: '' },
};

describe('sign-up form', () => {
  it('turns what was typed into the contract body', async () => {
    const { values, errors } = await resolve(signupResolver, filled);
    expect(errors).toEqual({});
    // Trimmed and upper-cased by the contract schema; phone spaces removed; empty coordinates left out.
    expect(values).toEqual({
      legalName: 'Apex Auto Components Pvt Ltd',
      gstin: '27AAECA1234F1Z5',
      name: 'Ramesh Kulkarni',
      email: 'ramesh@apexauto.in',
      phone: '9876543210',
      site: { label: 'Chakan plant', address: 'Gat 12, Chakan MIDC', city: 'Pune', pincode: '410501' },
    });
    expect(signupDetailsSchema.safeParse(values).success).toBe(true);
  });

  it('sends coordinates as numbers when they are typed', async () => {
    const { values } = await resolve(signupResolver, { ...filled, site: { ...filled.site, lat: '18.7606', lng: '73.8636' } });
    expect((values as { site: { lat: number; lng: number } }).site).toMatchObject({ lat: 18.7606, lng: 73.8636 });
  });

  it('puts a message on every empty required field, nested site fields included', async () => {
    const { errors } = await resolve(signupResolver, { ...SIGNUP_DEFAULTS, site: { ...SIGNUP_DEFAULTS.site, label: '' } });
    for (const path of ['legalName', 'name', 'site.label', 'site.address', 'site.city']) {
      expect(message(errors, path), path).toBe('Required');
    }
    expect(message(errors, 'email')).toBe('Required');
    // Messages written in the contract are kept.
    expect(message(errors, 'gstin')).toBe('Expected a 15-character GSTIN');
    expect(message(errors, 'phone')).toBe('Expected 10 to 13 digits');
    expect(message(errors, 'site.pincode')).toBe('Expected a 6-digit PIN code');
    // Optional coordinates are not complained about.
    expect(message(errors, 'site.lat')).toBeUndefined();
    expect(message(errors, 'site.lng')).toBeUndefined();
  });

  it('refuses a bad email and coordinates that are not numbers or out of range', async () => {
    const { errors } = await resolve(signupResolver, {
      ...filled,
      email: 'ramesh@',
      site: { ...filled.site, lat: 'north', lng: '200' },
    });
    expect(message(errors, 'email')).toBe('Enter a valid email address');
    expect(message(errors, 'site.lat')).toBe('Enter a number');
    expect(message(errors, 'site.lng')).toBe('Must be 180 or less');
    expect(Object.keys(errors).sort()).toEqual(['email', 'site']);
  });

  it('keeps form field names equal to body paths', () => {
    const body = toSignupBody(filled);
    expect(Object.keys(body)).toEqual(Object.keys(filled));
    expect(Object.keys(body.site)).toEqual(Object.keys(filled.site));
  });
});

describe('sign-in form', () => {
  it('needs an email to send the code to', async () => {
    const { errors } = await resolve(emailStepResolver, { email: '' });
    expect(message(errors, 'email')).toBe('Required');
    const { values } = await resolve(emailStepResolver, { email: ' priya@labconnect.in ' });
    expect(values).toEqual({ email: 'priya@labconnect.in' });
  });

  it('takes the typed code without spaces', async () => {
    const { values, errors } = await resolve(codeResolver, { code: ' 012 345 ' });
    expect(errors).toEqual({});
    expect(values).toEqual({ code: '012345' });
  });

  it('refuses a code that is not six digits', async () => {
    for (const code of ['', '12345', '1234567', '12a456']) {
      const { errors } = await resolve(codeResolver, { code });
      expect(message(errors, 'code'), code).toBe('Enter the 6-digit code');
    }
  });
});
