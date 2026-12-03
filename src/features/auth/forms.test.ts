import { describe, expect, it } from 'vitest';
import { signupBodySchema } from '@/contract';
import { messageAt as message, resolve } from '@/lib/form-testing';
import { SIGNUP_DEFAULTS, loginCodeResolver, loginResolver, setPasswordResolver, signupResolver, toSignupBody, type SignupFormValues } from './forms';

const filled: SignupFormValues = {
  legalName: ' Apex Auto Components Pvt Ltd ',
  gstin: '27aaeca1234f1z5',
  name: 'Ramesh Kulkarni',
  email: 'ramesh@apexauto.in',
  phone: '98765 43210',
  password: 'long-enough',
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
      password: 'long-enough',
      site: { label: 'Chakan plant', address: 'Gat 12, Chakan MIDC', city: 'Pune', pincode: '410501' },
    });
    expect(signupBodySchema.safeParse(values).success).toBe(true);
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
    expect(message(errors, 'password')).toBe('Use at least 8 characters');
    // Messages written in the contract are kept.
    expect(message(errors, 'gstin')).toBe('Expected a 15-character GSTIN');
    expect(message(errors, 'phone')).toBe('Expected 10 to 13 digits');
    expect(message(errors, 'site.pincode')).toBe('Expected a 6-digit PIN code');
    // Optional coordinates are not complained about.
    expect(message(errors, 'site.lat')).toBeUndefined();
    expect(message(errors, 'site.lng')).toBeUndefined();
  });

  it('refuses a bad email, a short password and coordinates that are not numbers or out of range', async () => {
    const { errors } = await resolve(signupResolver, {
      ...filled,
      email: 'ramesh@',
      password: 'short',
      site: { ...filled.site, lat: 'north', lng: '200' },
    });
    expect(message(errors, 'email')).toBe('Enter a valid email address');
    expect(message(errors, 'password')).toBe('Use at least 8 characters');
    expect(message(errors, 'site.lat')).toBe('Enter a number');
    expect(message(errors, 'site.lng')).toBe('Must be 180 or less');
    expect(Object.keys(errors).sort()).toEqual(['email', 'password', 'site']);
  });

  it('keeps form field names equal to body paths', () => {
    const body = toSignupBody(filled);
    expect(Object.keys(body)).toEqual(Object.keys(filled));
    expect(Object.keys(body.site)).toEqual(Object.keys(filled.site));
  });
});

describe('sign-in form', () => {
  it('needs an email and a password', async () => {
    const { errors } = await resolve(loginResolver, { email: '', password: '' });
    expect(message(errors, 'email')).toBe('Required');
    expect(message(errors, 'password')).toBe('Required');
  });

  it('passes a filled form through', async () => {
    const { values, errors } = await resolve(loginResolver, { email: ' priya@labconnect.in ', password: 'demo123' });
    expect(errors).toEqual({});
    expect(values).toEqual({ email: 'priya@labconnect.in', password: 'demo123' });
  });
});

describe('sign-in code form', () => {
  const challengeId = 'c'.repeat(43);

  it('sends the challenge with the code, without the spaces or dashes a person may type', async () => {
    const { values, errors } = await resolve(loginCodeResolver(challengeId), { code: ' 123 456 ' });
    expect(errors).toEqual({});
    expect(values).toEqual({ challengeId, code: '123456' });
    expect((await resolve(loginCodeResolver(challengeId), { code: '123-456' })).values).toEqual({ challengeId, code: '123456' });
  });

  it('asks for exactly six digits', async () => {
    for (const code of ['', '12345', '1234567', '12a456']) {
      const { errors } = await resolve(loginCodeResolver(challengeId), { code });
      expect(message(errors, 'code')).toBeTruthy();
    }
  });
});

describe('set-password form', () => {
  const token = 'a'.repeat(32);

  it('sends the token from the link with the new password', async () => {
    const { values, errors } = await resolve(setPasswordResolver(token), { password: 'new-password', confirm: 'new-password' });
    expect(errors).toEqual({});
    expect(values).toEqual({ token, password: 'new-password' });
  });

  it('refuses a short password before comparing the two', async () => {
    const { errors } = await resolve(setPasswordResolver(token), { password: 'short', confirm: 'other' });
    expect(message(errors, 'password')).toBe('Use at least 8 characters');
    expect(message(errors, 'confirm')).toBeUndefined();
  });

  it('refuses two passwords that differ', async () => {
    const { errors } = await resolve(setPasswordResolver(token), { password: 'new-password', confirm: 'new-passwore' });
    expect(message(errors, 'confirm')).toBe('The two passwords do not match');
  });
});

describe('passwords never carry whitespace', () => {
  it('strips spaces and tabs from the sign-in password', async () => {
    const { values } = await resolve(loginResolver, { email: 'ramesh@apexauto.in', password: '  \t demo 123 ' });
    expect(values).toEqual({ email: 'ramesh@apexauto.in', password: 'demo123' });
  });

  it('strips whitespace from the sign-up password', async () => {
    const { values } = await resolve(signupResolver, { ...filled, password: ' long enough ' });
    expect((values as { password: string }).password).toBe('longenough');
  });

  it('strips whitespace from both set-password fields before comparing them', async () => {
    const { values, errors } = await resolve(setPasswordResolver('t'.repeat(32)), { password: 'long-enough', confirm: ' long-enough\t' });
    expect(errors).toEqual({});
    expect(values).toEqual({ token: 't'.repeat(32), password: 'long-enough' });
  });
});
