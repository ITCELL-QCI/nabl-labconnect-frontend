// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Reports: the lab uploads its own signed PDF and types the ULR; the platform
 * stores the file and its SHA-256. No e-signature, no typed results, no pass/fail.
 *
 * One report per sample, each with its own ULR and the booking code as reference. A report with
 * `sampleId: null` is an older one that covers every sample of its booking. The lab releases
 * samples' reports one or more at a time; the booking is released when every sample being tested is.
 *
 * Versions: an amendment keeps the ULR, takes the next version number and marks
 * the previous version `superseded`.
 */
import { z } from 'zod';
import {
  bookingCodeSchema,
  idSchema,
  longTextSchema,
  reportNumberSchema,
  reportStatusSchema,
  sampleRefSchema,
  sha256Schema,
  signedLinkSchema,
  timestampSchema,
  ulrSchema,
} from './common';

/* ---------- share links ---------- */

export const DEFAULT_SHARE_LINK_DAYS = 30;
export const MAX_SHARE_LINK_DAYS = 90;

export const shareLinkSchema = z.object({
  id: idSchema,
  reportId: idSchema,
  /** Opaque. The page a recipient opens is `/shared/<token>` on the web app. */
  token: z.string(),
  expiresAt: timestampSchema,
  revokedAt: timestampSchema.nullable(),
  createdAt: timestampSchema,
});
export type ShareLink = z.infer<typeof shareLinkSchema>;

/** `POST /reports/:id/share-links`: the buyer makes a link to a released report. */
export const createShareLinkBodySchema = z.object({
  expiresInDays: z.int().min(1).max(MAX_SHARE_LINK_DAYS).default(DEFAULT_SHARE_LINK_DAYS),
});
export type CreateShareLinkBody = z.infer<typeof createShareLinkBodySchema>;

/* ---------- report ---------- */

/**
 * One version of one report PDF.
 *
 * Role visibility: `draft` reports are sent to the lab and the admin only; the
 * buyer sees a report from the moment the booking is released. `shareLinks` is
 * sent to the buyer only (absent for lab and admin).
 */
export const reportSchema = z.object({
  id: idSchema,
  bookingId: idSchema,
  ulr: z.string(),
  /** The lab's own report number, shown beside the ULR; `null` on reports uploaded before 6.2. */
  reportNumber: z.string().nullable(),
  version: z.int().min(1),
  status: reportStatusSchema,
  /** The sample this PDF covers; `null` on an older report that covers all samples of the booking. */
  sampleId: idSchema.nullable(),
  /** The covered sample's reference; `null` on an older whole-booking report. */
  sampleRef: sampleRefSchema.nullable(),
  /** SHA-256 of the PDF, shown on the verify page. */
  sha256: z.string(),
  fileName: z.string(),
  sizeBytes: z.int().min(0),
  uploadedAt: timestampSchema,
  /** `null` while the report is a draft. */
  releasedAt: timestampSchema.nullable(),
  releasedByName: z.string().nullable(),
  /** Set on version 2 and later. */
  amendmentReason: z.string().nullable(),
  /** Buyer only: the buyer's links to this version, live and revoked. */
  shareLinks: z.array(shareLinkSchema).optional(),
});
export type Report = z.infer<typeof reportSchema>;

/**
 * `POST /bookings/:id/reports`: the lab uploads the report PDF of one sample being tested
 * (`in_testing`). The report is stored as a `draft`; nothing is shown to the buyer until the
 * sample is released (`POST /bookings/:id/release`).
 *
 * - `fileId`: an upload of kind `report_pdf`
 * - `confirmedCode`: the lab re-types the booking code so the PDF lands on the right booking; a
 *   difference is `BOOKING_CODE_MISMATCH`
 *
 * Uploading again for the same sample replaces its draft. A ULR already used by another report is
 * `DUPLICATE_ULR`.
 */
export const uploadReportBodySchema = z.object({
  fileId: idSchema,
  ulr: ulrSchema,
  /** The lab's own report number printed on the PDF (section 6.2). */
  reportNumber: reportNumberSchema,
  sampleId: idSchema,
  confirmedCode: z.string().trim().toUpperCase().pipe(bookingCodeSchema),
});
export type UploadReportBody = z.infer<typeof uploadReportBodySchema>;

/**
 * `POST /bookings/:id/release`: the lab releases the draft reports of the given samples (each must
 * be `in_testing` with a draft). Each sample's share of the lab's money becomes available; when no
 * sample is left in testing the booking becomes `RELEASED`. A sample without a draft is
 * `SAMPLES_NOT_COVERED`.
 */
export const releaseReportsBodySchema = z.object({
  sampleIds: z
    .array(idSchema)
    .min(1)
    .max(10)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Each sample once' }),
});
export type ReleaseReportsBody = z.infer<typeof releaseReportsBodySchema>;

/**
 * `POST /reports/:id/amend`: the lab replaces a released report with a corrected
 * PDF. `:id` must be the current (`released`) version. The ULR is kept, the
 * version goes up by one, and the old version becomes `superseded`. Allowed
 * while the booking is `RELEASED` or `DISPUTED`. The response is the new version.
 */
export const amendReportBodySchema = z.object({
  /** An upload of kind `report_pdf`. */
  fileId: idSchema,
  reason: longTextSchema,
});
export type AmendReportBody = z.infer<typeof amendReportBodySchema>;

/**
 * `GET /reports/:id/download` response: a short-lived link to the PDF, for the
 * booking's buyer, its lab, or the admin. The buyer cannot download a draft.
 */
export const reportDownloadSchema = signedLinkSchema.extend({
  sha256: z.string(),
});
export type ReportDownload = z.infer<typeof reportDownloadSchema>;

/* ---------- public: shared report ---------- */

export const sharedTokenParamsSchema = z.object({
  token: z.string().min(16).max(256),
});
export type SharedTokenParams = z.infer<typeof sharedTokenParamsSchema>;

const publicLabSchema = z.object({
  name: z.string(),
  city: z.string(),
  nablCertNo: z.string(),
});

const publicSampleSchema = z.object({
  /** The sample's name; on an older whole-booking report, the names of all its samples. */
  name: z.string(),
  grade: z.string().nullable(),
  /** `null` when the report covers all samples of its booking. */
  sampleRef: sampleRefSchema.nullable(),
});

/**
 * `GET /shared/:token` response: the report behind a share link. An unknown
 * token is `NOT_FOUND`; an expired or revoked link is `LINK_EXPIRED`. If the
 * report has since been amended, `status` is `superseded` and `currentVersion`
 * is higher than `version`.
 */
export const sharedReportSchema = z.object({
  ulr: z.string(),
  /** The lab's own report number, shown beside the ULR; `null` on older reports. */
  reportNumber: z.string().nullable(),
  version: z.int().min(1),
  status: reportStatusSchema,
  currentVersion: z.int().min(1),
  releasedAt: timestampSchema,
  sha256: z.string(),
  lab: publicLabSchema,
  sample: publicSampleSchema,
  download: signedLinkSchema,
  linkExpiresAt: timestampSchema,
});
export type SharedReport = z.infer<typeof sharedReportSchema>;

/* ---------- public: verify ---------- */

export const ulrParamsSchema = z.object({
  ulr: ulrSchema,
});
export type UlrParams = z.infer<typeof ulrParamsSchema>;

/**
 * `GET /verify/:ulr` response: what anyone may know about a ULR. A ULR with no
 * released report is `NOT_FOUND`. `versions` is newest first and never includes
 * drafts; `current` is the one with status `released`.
 */
export const verifyReportSchema = z.object({
  ulr: z.string(),
  /** The lab's own report number, shown beside the ULR; `null` on older reports. */
  reportNumber: z.string().nullable(),
  lab: publicLabSchema,
  sample: publicSampleSchema,
  current: z.object({
    version: z.int().min(1),
    releasedAt: timestampSchema,
    sha256: z.string(),
  }),
  versions: z.array(
    z.object({
      version: z.int().min(1),
      status: reportStatusSchema,
      releasedAt: timestampSchema,
      sha256: z.string(),
    }),
  ),
});
export type VerifyReport = z.infer<typeof verifyReportSchema>;

/**
 * `POST /verify/:ulr/hash`: checks a PDF against the stored hashes. The browser
 * computes the SHA-256 of the chosen file itself (Web Crypto) and sends only the
 * hash, so the PDF never leaves the visitor's machine.
 */
export const verifyHashBodySchema = z.object({
  sha256: sha256Schema,
});
export type VerifyHashBody = z.infer<typeof verifyHashBodySchema>;

/**
 * `POST /verify/:ulr/hash` response.
 * - `matches: true`, `matchedStatus: 'released'`: genuine and current
 * - `matches: true`, `matchedStatus: 'superseded'`: genuine but replaced by a later version
 * - `matches: false`: not a file the lab released under this ULR
 */
export const verifyHashResultSchema = z.object({
  ulr: z.string(),
  matches: z.boolean(),
  matchedVersion: z.int().min(1).nullable(),
  matchedStatus: reportStatusSchema.nullable(),
});
export type VerifyHashResult = z.infer<typeof verifyHashResultSchema>;
