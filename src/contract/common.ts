// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Building blocks used by every area of the contract: primitive field schemas,
 * enum schemas, pagination, the error shape and small shared objects.
 *
 * Units (uniform across the contract):
 * - every field ending in `Paise` is an integer number of paise (1 rupee = 100 paise)
 * - every field ending in `Bps` is an integer number of basis points (1800 = 18%)
 * - every field ending in `At`, `By` or `Until` is an ISO 8601 timestamp
 * - every field ending in `Date`, plus `validFrom` / `validTo` / `expectedArrival`, is `YYYY-MM-DD`
 */
import { z } from 'zod';
import {
  ACCREDITATION_STATUSES,
  ATTACHMENT_KINDS,
  BOOKING_FLAGS,
  BOOKING_STATUSES,
  CANCELLED_BY,
  COUNTER_STATUSES,
  DISPATCH_MODES,
  DISPUTE_REASONS,
  DISPUTE_STATUSES,
  FILE_KINDS,
  HAZARD_CLASSES,
  INTAKE_CHECKS,
  INTAKE_OUTCOMES,
  INVOICE_TYPES,
  LAB_APPLICATION_STATUSES,
  LEDGER_ACCOUNTS,
  LEDGER_ENTRY_TYPES,
  NOTIFICATION_CHANNELS,
  ORG_TYPES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  PAYOUT_STATUSES,
  REFUND_STATUSES,
  REFUND_TRIGGERS,
  REJECT_REASONS,
  REPORT_STATUSES,
  ROLES,
  SAMPLE_STATUSES,
  USER_STATUSES,
} from './enums';

/* ---------- primitives ---------- */

/** A UUID string (RFC 4122 / 9562). Every `id` in the API is one. */
export const idSchema = z.uuid();
export type Id = z.infer<typeof idSchema>;

/** ISO 8601 timestamp with `Z` or an explicit offset, e.g. `2026-12-01T04:30:00.000Z`. */
export const timestampSchema = z.iso.datetime({ offset: true });
export type Timestamp = z.infer<typeof timestampSchema>;

/** Calendar date `YYYY-MM-DD`, read in Asia/Kolkata. */
export const dateSchema = z.iso.date();
export type DateOnly = z.infer<typeof dateSchema>;

/** Wall-clock time `HH:MM` (24 h), read in Asia/Kolkata. */
export const timeOfDaySchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');
export type TimeOfDay = z.infer<typeof timeOfDaySchema>;

/** Money: a non-negative integer number of paise. */
export const paiseSchema = z.int().min(0);
export type Paise = z.infer<typeof paiseSchema>;

/** Money that may be negative (a price adjustment). Integer paise. */
export const signedPaiseSchema = z.int();
export type SignedPaise = z.infer<typeof signedPaiseSchema>;

/** A rate in basis points, 0 to 10000 (0% to 100%). */
export const bpsSchema = z.int().min(0).max(10000);
export type Bps = z.infer<typeof bpsSchema>;

/** Required single-line text, trimmed. */
export const shortTextSchema = z.string().trim().min(1).max(200);
/** Required free text (notes, reasons), trimmed. */
export const longTextSchema = z.string().trim().min(1).max(2000);

export const emailSchema = z.email().max(254);
/** Indian mobile or landline, digits only with an optional leading +. */
export const phoneSchema = z.string().trim().regex(/^\+?[0-9]{10,13}$/, 'Expected 10 to 13 digits');
export const pincodeSchema = z.string().regex(/^[1-9][0-9]{5}$/, 'Expected a 6-digit PIN code');
export const gstinSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Expected a 15-character GSTIN');
export const panSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/, 'Expected a 10-character PAN');
export const ifscSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'Expected an 11-character IFSC');
export const latSchema = z.number().min(-90).max(90);
export const lngSchema = z.number().min(-180).max(180);

/** Booking code shown to people, e.g. `LS-24811`. Not the booking id. */
export const bookingCodeSchema = z.string().regex(/^LS-[0-9]{5,}$/);
/** Sample reference printed on the slip, e.g. `LS-24811-S2`. */
export const sampleRefSchema = z.string().regex(/^LS-[0-9]{5,}-S[0-9]+$/);
/** SHA-256 as 64 lowercase hex characters. */
export const sha256Schema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[0-9a-f]{64}$/, 'Expected 64 hex characters');
/**
 * ULR as typed by the lab. Stored trimmed and upper-cased: letters, digits and
 * hyphens only, so it is safe as the `:ulr` path segment. The format is
 * deliberately loose because NABL has changed it over time.
 */
export const ulrSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9-]{5,39}$/, 'Expected 6 to 40 letters and digits');

/**
 * The lab's own report number, printed on the report beside the ULR (proposal
 * section 6.2). Free-form because each lab numbers its reports its own way;
 * stored trimmed.
 */
export const reportNumberSchema = z.string().trim().min(1).max(60);

/* ---------- enum schemas ---------- */

export const roleSchema = z.enum(ROLES);
export const orgTypeSchema = z.enum(ORG_TYPES);
export const userStatusSchema = z.enum(USER_STATUSES);
export const labApplicationStatusSchema = z.enum(LAB_APPLICATION_STATUSES);
export const accreditationStatusSchema = z.enum(ACCREDITATION_STATUSES);
export const bookingStatusSchema = z.enum(BOOKING_STATUSES);
export const hazardClassSchema = z.enum(HAZARD_CLASSES);
export const dispatchModeSchema = z.enum(DISPATCH_MODES);
export const counterStatusSchema = z.enum(COUNTER_STATUSES);
export const intakeOutcomeSchema = z.enum(INTAKE_OUTCOMES);
export const intakeCheckSchema = z.enum(INTAKE_CHECKS);
export const rejectReasonSchema = z.enum(REJECT_REASONS);
export const cancelledBySchema = z.enum(CANCELLED_BY);
export const bookingFlagSchema = z.enum(BOOKING_FLAGS);
export const reportStatusSchema = z.enum(REPORT_STATUSES);
export const attachmentKindSchema = z.enum(ATTACHMENT_KINDS);
export const fileKindSchema = z.enum(FILE_KINDS);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);
export const paymentStatusSchema = z.enum(PAYMENT_STATUSES);
export const ledgerAccountSchema = z.enum(LEDGER_ACCOUNTS);
export const ledgerEntryTypeSchema = z.enum(LEDGER_ENTRY_TYPES);
export const payoutStatusSchema = z.enum(PAYOUT_STATUSES);
export const refundStatusSchema = z.enum(REFUND_STATUSES);
export const refundTriggerSchema = z.enum(REFUND_TRIGGERS);
export const invoiceTypeSchema = z.enum(INVOICE_TYPES);
export const disputeStatusSchema = z.enum(DISPUTE_STATUSES);
export const disputeReasonSchema = z.enum(DISPUTE_REASONS);
export const notificationChannelSchema = z.enum(NOTIFICATION_CHANNELS);
export const sampleStatusSchema = z.enum(SAMPLE_STATUSES);

/* ---------- params ---------- */

/** `:id` path parameter. */
export const idParamsSchema = z.object({ id: idSchema });
export type IdParams = z.infer<typeof idParamsSchema>;

/* ---------- query helpers ---------- */

/** A boolean sent in a query string: `true`/`false`/`1`/`0`. */
export const queryBooleanSchema = z.union([z.boolean(), z.stringbool()]);

/**
 * A query parameter holding one or more enum values, sent comma-separated
 * (`status=PAID,SHIPPED`) or already as an array. Parses to an array.
 */
export function csvEnumSchema<const T extends readonly [string, ...string[]]>(values: T) {
  return z
    .union([z.string(), z.array(z.string())])
    .transform((v) => (Array.isArray(v) ? v : v.split(',')).map((s) => s.trim()).filter(Boolean))
    .pipe(z.array(z.enum(values)).min(1));
}

/* ---------- pagination ---------- */

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** `page` (from 1) and `pageSize` query parameters accepted by every list endpoint. */
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
});
export type PageQuery = z.infer<typeof pageQuerySchema>;

/** The list envelope: `{ items, total, page, pageSize }`. `total` counts all matches, not just this page. */
export function paginated<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    total: z.int().min(0),
    page: z.int().min(1),
    pageSize: z.int().min(1),
  });
}
export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/* ---------- errors ---------- */

export const ERROR_CODES = [
  // generic
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'INVALID_CREDENTIALS',
  'FORBIDDEN',
  'NOT_FOUND',
  'RATE_LIMITED',
  'INTERNAL_ERROR',
  // identity
  'EMAIL_ALREADY_REGISTERED',
  'INVALID_TOKEN',
  'GSTIN_INVALID',
  /** The mail server refused the address (it does not exist, or bounced before and is blocked). */
  'EMAIL_UNDELIVERABLE',
  /** Email could not be sent for now (the mail server is down or refused us); trying later may work. */
  'EMAIL_SERVICE_UNAVAILABLE',
  // files
  'FILE_TOO_LARGE',
  'UNSUPPORTED_FILE_TYPE',
  'INVALID_FILE_REFERENCE',
  // booking
  'INVALID_STATE_TRANSITION',
  'DEADLINE_PASSED',
  'LAB_NOT_BOOKABLE',
  'TEST_NOT_AVAILABLE',
  /** Accept refused: a "price on request" test of an accepted sample was given no price. */
  'UNPRICED_TEST',
  'BOOKING_CODE_MISMATCH',
  // reports
  'DUPLICATE_ULR',
  'SAMPLES_NOT_COVERED',
  'LINK_EXPIRED',
  // money
  'PAYMENT_ALREADY_CAPTURED',
  /** The payment gateway could not be reached, refused the request, or answered in a way we could not trust; trying later may work. */
  'PAYMENT_GATEWAY_UNAVAILABLE',
  'WEBHOOK_SIGNATURE_INVALID',
  'INSUFFICIENT_BALANCE',
  'BANK_ACCOUNT_NOT_VERIFIED',
  'REFUND_ALREADY_PROCESSED',
  // admin
  'LAB_ALREADY_SUSPENDED',
  'APPLICATION_ALREADY_REVIEWED',
  'DISPUTE_ALREADY_CLOSED',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
export const errorCodeSchema = z.enum(ERROR_CODES);

/**
 * HTTP status sent with each error code. State and deadline violations are 409
 * (PLAN A8); a request that is well-formed but contradicts the booking is 422.
 */
export const ERROR_HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  EMAIL_ALREADY_REGISTERED: 409,
  INVALID_TOKEN: 400,
  GSTIN_INVALID: 422,
  EMAIL_UNDELIVERABLE: 422,
  EMAIL_SERVICE_UNAVAILABLE: 503,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_FILE_TYPE: 415,
  INVALID_FILE_REFERENCE: 422,
  INVALID_STATE_TRANSITION: 409,
  DEADLINE_PASSED: 409,
  LAB_NOT_BOOKABLE: 409,
  TEST_NOT_AVAILABLE: 409,
  UNPRICED_TEST: 409,
  BOOKING_CODE_MISMATCH: 422,
  DUPLICATE_ULR: 409,
  SAMPLES_NOT_COVERED: 409,
  LINK_EXPIRED: 410,
  PAYMENT_ALREADY_CAPTURED: 409,
  PAYMENT_GATEWAY_UNAVAILABLE: 503,
  WEBHOOK_SIGNATURE_INVALID: 401,
  INSUFFICIENT_BALANCE: 409,
  BANK_ACCOUNT_NOT_VERIFIED: 409,
  REFUND_ALREADY_PROCESSED: 409,
  LAB_ALREADY_SUSPENDED: 409,
  APPLICATION_ALREADY_REVIEWED: 409,
  DISPUTE_ALREADY_CLOSED: 409,
};

/** The one error body: `{ code, message, details? }`. `message` is safe to show to the user. */
export const errorSchema = z.object({
  code: errorCodeSchema,
  message: z.string(),
  details: z.unknown().optional(),
});
export type ApiError = z.infer<typeof errorSchema>;

/** Shape of `details` when `code` is `VALIDATION_FAILED`. `path` is dot-joined, e.g. `site.pincode`. */
export const validationDetailsSchema = z.object({
  issues: z.array(z.object({ path: z.string(), message: z.string() })),
});
export type ValidationDetails = z.infer<typeof validationDetailsSchema>;

/* ---------- small shared objects ---------- */

/** Response of an endpoint that has nothing else to say. */
export const okSchema = z.object({ ok: z.literal(true) });
export type Ok = z.infer<typeof okSchema>;

/** A request body with no fields. Clients may send `{}` or nothing. */
export const emptyBodySchema = z.object({});
export type EmptyBody = z.infer<typeof emptyBodySchema>;

/** A stored file as it appears inside other responses. Fetch a link with `GET /files/:id`. */
export const fileRefSchema = z.object({
  id: idSchema,
  kind: fileKindSchema,
  name: z.string(),
  sizeBytes: z.int().min(0),
  contentType: z.string(),
});
export type FileRef = z.infer<typeof fileRefSchema>;

/** The few booking fields other lists (ledger, refunds, disputes) show beside their own rows. */
export const bookingRefSchema = z.object({
  id: idSchema,
  code: bookingCodeSchema,
  /** The names of the booking's samples, in order. */
  sampleNames: z.array(z.string()),
  status: bookingStatusSchema,
});
export type BookingRef = z.infer<typeof bookingRefSchema>;

/** A short-lived download link issued by the storage adapter. */
export const signedLinkSchema = z.object({
  /** Saves the file (the browser downloads it under `fileName`). */
  url: z.url(),
  /**
   * Shows the file in the browser tab, for a preview before downloading. Only for PDFs and images
   * (every upload is one); null for any other type.
   */
  viewUrl: z.url().nullable(),
  expiresAt: timestampSchema,
  fileName: z.string(),
});
export type SignedLink = z.infer<typeof signedLinkSchema>;
