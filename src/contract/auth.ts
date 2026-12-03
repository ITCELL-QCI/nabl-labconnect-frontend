// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Auth: buyer sign-up, login in two steps (password, then a one-time code sent
 * by email), logout, the current user, and setting a password from an invitation link. The session is an HTTP-only cookie set by the API;
 * no token appears in any body.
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
  timestampSchema,
  userStatusSchema,
} from './common';

export const PASSWORD_MIN_LENGTH = 8;

/** Passwords never contain whitespace: spaces, tabs and line breaks are removed before any length check. */
export function stripWhitespace(value: string): string {
  return value.replace(/\s/g, '');
}

/** A password with its whitespace removed, then checked for length. The cap before stripping bounds the work. */
const strippedPassword = (min: number) =>
  z.string().max(512).transform(stripWhitespace).pipe(z.string().min(min).max(128));

export const passwordSchema = strippedPassword(PASSWORD_MIN_LENGTH);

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

/** `POST /auth/signup`: creates the buyer organisation, its one user and its first (default) site, and logs in. */
export const signupBodySchema = z.object({
  legalName: shortTextSchema,
  /** Checked through the GSTIN adapter; a refusal is `GSTIN_INVALID`. */
  gstin: gstinSchema,
  pan: panSchema.optional(),
  name: shortTextSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  site: siteInputSchema,
});
export type SignupBody = z.infer<typeof signupBodySchema>;

/**
 * `POST /auth/login`: step one of logging in. Wrong email or password is
 * `INVALID_CREDENTIALS`. A right one starts no session: it emails a one-time
 * code and answers with a `LoginChallenge`; `POST /auth/login/verify` finishes.
 */
export const loginBodySchema = z.object({
  email: emailSchema,
  password: strippedPassword(1),
});
export type LoginBody = z.infer<typeof loginBodySchema>;

export const LOGIN_CODE_LENGTH = 6;
export const loginCodeSchema = z
  .string()
  .trim()
  .regex(new RegExp(`^[0-9]{${LOGIN_CODE_LENGTH}}$`), `Expected the ${LOGIN_CODE_LENGTH}-digit code`);

/** An open login waiting for its code. Response of `POST /auth/login` and `POST /auth/login/resend`. */
export const loginChallengeSchema = z.object({
  /** Opaque; sent back with the code. */
  challengeId: z.string().min(16).max(64),
  /** Where the code went, partly hidden, e.g. `ra****@apexauto.in`. */
  maskedEmail: z.string(),
  /** The code stops working at this time. */
  expiresAt: timestampSchema,
  /** A new code can be asked for from this time; `null` when no more resends are allowed. */
  resendAvailableAt: timestampSchema.nullable(),
});
export type LoginChallenge = z.infer<typeof loginChallengeSchema>;

/**
 * `POST /auth/login/verify`: step two. A right code sets the session cookie and
 * answers with `Me`. Wrong code: `OTP_INVALID` (details `{ attemptsLeft }`);
 * the last allowed wrong code: `OTP_TOO_MANY_ATTEMPTS`; a used, expired or
 * unknown challenge: `OTP_EXPIRED`. In every case but the first, start again at
 * `POST /auth/login`.
 */
export const loginVerifyBodySchema = z.object({
  challengeId: loginChallengeSchema.shape.challengeId,
  code: loginCodeSchema,
});
export type LoginVerifyBody = z.infer<typeof loginVerifyBodySchema>;

/**
 * `POST /auth/login/resend`: emails a new code for the same challenge; the old
 * code stops working. Too early, or too many resends: `RATE_LIMITED`.
 */
export const loginResendBodySchema = z.object({
  challengeId: loginChallengeSchema.shape.challengeId,
});
export type LoginResendBody = z.infer<typeof loginResendBodySchema>;

/**
 * `POST /auth/set-password`: public. `token` comes from the invitation email a lab
 * user gets when its application is approved or the admin creates the lab. It
 * activates the user (`invited` to `active`). It does not log in: the client then
 * logs in with `POST /auth/login` and `POST /auth/login/verify`. A bad or used token is `INVALID_TOKEN`.
 */
export const setPasswordBodySchema = z.object({
  token: z.string().min(16).max(256),
  password: passwordSchema,
});
export type SetPasswordBody = z.infer<typeof setPasswordBodySchema>;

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
