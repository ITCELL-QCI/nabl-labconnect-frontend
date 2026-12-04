import { loginBodySchema, requestOtpBodySchema, signupDetailsSchema } from '@/contract';
import { contractResolver, numberOrUndefined } from '@/lib/forms';

/* ---------- sign in and sign up: an emailed one-time code ---------- */

export interface EmailStepValues {
  email: string;
}

export const emailStepResolver = contractResolver(requestOtpBodySchema, (values: EmailStepValues) => ({
  email: values.email.trim(),
}));

export interface CodeStepValues {
  code: string;
}

/** The code input alone; the email (and the sign-up details) come from the first step. */
export const codeResolver = contractResolver(loginBodySchema.pick({ code: true }), (values: CodeStepValues) => ({
  code: values.code,
}));

/* ---------- buyer sign-up ---------- */

/** What the sign-up inputs hold. Names match the paths of the request body. */
export interface SignupFormValues {
  legalName: string;
  gstin: string;
  name: string;
  email: string;
  phone: string;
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
  site: { label: 'Main site', address: '', city: '', pincode: '', lat: '', lng: '' },
};

export const SIGNUP_FIELDS = [
  'legalName',
  'gstin',
  'name',
  'email',
  'phone',
  'site.label',
  'site.address',
  'site.city',
  'site.pincode',
  'site.lat',
  'site.lng',
] as const;

/** The sign-up details for what was typed (the code is added in the second step). Empty coordinates are left out. */
export function toSignupBody(values: SignupFormValues) {
  return {
    legalName: values.legalName,
    gstin: values.gstin,
    name: values.name,
    email: values.email.trim(),
    phone: values.phone.replace(/[\s-]/g, ''),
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

export const signupResolver = contractResolver(signupDetailsSchema, toSignupBody);
