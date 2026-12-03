import { loginBodySchema, loginVerifyBodySchema, setPasswordBodySchema, signupBodySchema, stripWhitespace } from '@/contract';
import type { FormEvent } from 'react';
import { contractResolver, numberOrUndefined } from '@/lib/forms';

/* ---------- passwords never contain whitespace (the contract schemas strip it too) ---------- */

/**
 * `onInput` for password inputs: drops whitespace as it is typed or pasted, before React Hook Form
 * reads the value (React runs `onInput` before `onChange`).
 */
export function blockWhitespace(event: FormEvent<HTMLInputElement>) {
  const input = event.currentTarget;
  const clean = stripWhitespace(input.value);
  if (clean !== input.value) input.value = clean;
}

/* ---------- sign in ---------- */

export interface LoginFormValues {
  email: string;
  password: string;
}

export const loginResolver = contractResolver(loginBodySchema, (values: LoginFormValues) => ({
  email: values.email.trim(),
  password: values.password,
}));

/* ---------- sign in, step two: the emailed code ---------- */

export interface LoginCodeFormValues {
  code: string;
}

/** The challenge comes from step one, not from an input. Spaces and dashes a person may type are dropped. */
export function loginCodeResolver(challengeId: string) {
  return contractResolver(loginVerifyBodySchema, (values: LoginCodeFormValues) => ({
    challengeId,
    code: values.code.replace(/[\s-]/g, ''),
  }));
}

/* ---------- buyer sign-up ---------- */

/** What the sign-up inputs hold. Names match the paths of the request body. */
export interface SignupFormValues {
  legalName: string;
  gstin: string;
  name: string;
  email: string;
  phone: string;
  password: string;
  site: {
    label: string;
    address: string;
    city: string;
    pincode: string;
    /** Text of the optional coordinate inputs; empty means "not given". */
    lat: string;
    lng: string;
  };
}

export const SIGNUP_DEFAULTS: SignupFormValues = {
  legalName: '',
  gstin: '',
  name: '',
  email: '',
  phone: '',
  password: '',
  site: { label: 'Main site', address: '', city: '', pincode: '', lat: '', lng: '' },
};

export const SIGNUP_FIELDS = [
  'legalName',
  'gstin',
  'name',
  'email',
  'phone',
  'password',
  'site.label',
  'site.address',
  'site.city',
  'site.pincode',
  'site.lat',
  'site.lng',
] as const;

/** The `POST /auth/signup` body for what was typed. Empty coordinates are left out. */
export function toSignupBody(values: SignupFormValues) {
  return {
    legalName: values.legalName,
    gstin: values.gstin,
    name: values.name,
    email: values.email.trim(),
    phone: values.phone.replace(/[\s-]/g, ''),
    password: values.password,
    site: {
      label: values.site.label,
      address: values.site.address,
      city: values.site.city,
      pincode: values.site.pincode.trim(),
      lat: numberOrUndefined(values.site.lat),
      lng: numberOrUndefined(values.site.lng),
    },
  };
}

export const signupResolver = contractResolver(signupBodySchema, toSignupBody);

/* ---------- set password ---------- */

export interface SetPasswordFormValues {
  password: string;
  confirm: string;
}

/** The token comes from the link, not from an input. */
export function setPasswordResolver(token: string) {
  const base = contractResolver(setPasswordBodySchema, (values: SetPasswordFormValues) => ({
    token,
    password: values.password,
  }));
  const resolver: typeof base = async (values, context, options) => {
    const result = await base(values, context, options);
    if (!('password' in result.errors) && stripWhitespace(values.confirm) !== stripWhitespace(values.password)) {
      return { values: {}, errors: { confirm: { type: 'validate', message: 'The two passwords do not match' } } };
    }
    return result;
  };
  return resolver;
}
