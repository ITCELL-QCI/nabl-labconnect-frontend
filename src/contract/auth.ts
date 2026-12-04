// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Auth: buyer sign-up, one-time-code (OTP) login, logout and the current user.
 * There are no passwords: a user signs in with a 6-digit code emailed to them.
 * The session is an HTTP-only cookie set by the API; no token appears in any body.
 */
import { z } from 'zod';
import {
  emailSchema,
  gstinSchema,
  idSchema,
  latSchema,
  lngSchema,
  orgTypeSchema,
  panSchema,
  phoneSchema,
  pincodeSchema,
  roleSchema,
  shortTextSchema,
  userStatusSchema,
} from './common';

/** Digits in a login code. */
export const OTP_LENGTH = 6;
/** How long a login code is valid. */
export const OTP_TTL_MINUTES = 10;

/** Address fields of a buyer site as typed in a form. Shared by sign-up and `POST /buyer/sites`. */
export const siteInputSchema = z.object({
  label: shortTextSchema,
  address: z.string().trim().min(1).max(500),
  city: shortTextSchema,
  pincode: pincodeSchema,
  /** Optional coordinates. Without them the site has no distance in search results. */
  lat: latSchema.optional(),
  lng: lngSchema.optional(),
});
export type SiteInput = z.infer<typeof siteInputSchema>;

/** What a buyer types to sign up: the organisation, its one user and its first (default) site. */
export const signupDetailsSchema = z.object({
  legalName: shortTextSchema,
  /** Checked through the GSTIN adapter; a refusal is `GSTIN_INVALID`. */
  gstin: gstinSchema,
  pan: panSchema.optional(),
  name: shortTextSchema,
  email: emailSchema,
  phone: phoneSchema,
  site: siteInputSchema,
});
export type SignupDetails = z.infer<typeof signupDetailsSchema>;

/** A 6-digit emailed code, as typed: spaces are ignored. */
export const otpCodeSchema = z
  .string()
  .transform((value) => value.replace(/\s/g, ''))
  .pipe(z.string().regex(new RegExp(`^[0-9]{${OTP_LENGTH}}$`), `Enter the ${OTP_LENGTH}-digit code`));

/**
 * `POST /auth/signup/otp`: public. Checks the sign-up details (an email that
 * already has an account is `EMAIL_ALREADY_REGISTERED`, a refused GSTIN is
 * `GSTIN_INVALID`) and emails a code to the address, to prove it belongs to the
 * person signing up. Nothing is created. Too many requests is `RATE_LIMITED`.
 */
export const signupOtpBodySchema = signupDetailsSchema;
export type SignupOtpBody = z.infer<typeof signupOtpBodySchema>;

/**
 * `POST /auth/signup`: the same details and the emailed code. Creates the buyer
 * organisation, its user and its first (default) site, and logs in. A wrong,
 * expired or used code is `INVALID_CREDENTIALS`; too many wrong codes is `RATE_LIMITED`.
 */
export const signupBodySchema = signupDetailsSchema.safeExtend({
  code: otpCodeSchema,
});
export type SignupBody = z.infer<typeof signupBodySchema>;

/**
 * `POST /auth/otp`: public. Emails a login code to the user with this email.
 * The answer is the same whether or not the account exists, so it cannot be
 * used to find out who is registered. Too many requests is `RATE_LIMITED`.
 */
export const requestOtpBodySchema = z.object({
  email: emailSchema,
});
export type RequestOtpBody = z.infer<typeof requestOtpBodySchema>;

/**
 * `POST /auth/login`: the email and the code it was sent. A wrong, expired or
 * used code is `INVALID_CREDENTIALS`; too many wrong codes is `RATE_LIMITED`.
 */
export const loginBodySchema = z.object({
  email: emailSchema,
  code: otpCodeSchema,
});
export type LoginBody = z.infer<typeof loginBodySchema>;

export const userSchema = z.object({
  id: idSchema,
  role: roleSchema,
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  status: userStatusSchema,
});
export type User = z.infer<typeof userSchema>;

/** The session's user and what it belongs to. Response of signup, login and `GET /auth/me`. */
export const meSchema = z.object({
  user: userSchema,
  /** `null` for the admin. */
  organisation: z
    .object({
      id: idSchema,
      type: orgTypeSchema,
      legalName: z.string(),
      gstin: z.string().nullable(),
    })
    .nullable(),
  /** The lab user's site. `null` for buyer and admin. */
  labSite: z.object({ id: idSchema, name: z.string() }).nullable(),
  /** The buyer's default site, used as the origin of search distances. `null` for lab and admin. */
  defaultSite: z.object({ id: idSchema, label: z.string(), city: z.string() }).nullable(),
});
export type Me = z.infer<typeof meSchema>;
