// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Lab onboarding: the public application and the admin's review of it.
 * Approval creates the lab organisation, its site and its one user (status
 * `active`), and emails that user an onboarding email with a link to sign in.
 */
import { z } from 'zod';
import {
  dateSchema,
  emailSchema,
  fileRefSchema,
  gstinSchema,
  idSchema,
  labApplicationStatusSchema,
  longTextSchema,
  pageQuerySchema,
  paginated,
  phoneSchema,
  pincodeSchema,
  shortTextSchema,
  signedLinkSchema,
  timestampSchema,
} from './common';
import { fileIdsSchema } from './files';

/**
 * `GET /lab-applications/template` response: a link to the platform's application
 * PDF (the `lab_application_template_key` setting), or `null` when the admin has
 * not uploaded one yet.
 */
export const labApplicationTemplateSchema = z.object({
  template: signedLinkSchema.nullable(),
});
export type LabApplicationTemplate = z.infer<typeof labApplicationTemplateSchema>;

/** The basic fields of a lab, typed by the applicant or by the admin creating a lab directly. */
export const labBasicsSchema = z
  .object({
    labName: shortTextSchema,
    nablCertNo: shortTextSchema,
    validFrom: dateSchema,
    validTo: dateSchema,
    address: z.string().trim().min(1).max(500),
    city: shortTextSchema,
    pincode: pincodeSchema,
    contactName: shortTextSchema,
    /** Becomes the lab user's login email on approval. */
    email: emailSchema,
    phone: phoneSchema,
    gstin: gstinSchema,
  })
  .refine((v) => v.validFrom <= v.validTo, { message: 'validTo must not be before validFrom', path: ['validTo'] });
export type LabBasics = z.infer<typeof labBasicsSchema>;

/**
 * `POST /lab-applications`: public. Upload the filled application PDF (kind
 * `application_form`) and any certificates (kind `application_doc`) through
 * `POST /files` first.
 */
export const createLabApplicationBodySchema = labBasicsSchema.safeExtend({
  applicationFormFileId: idSchema,
  documentFileIds: fileIdsSchema.default([]),
});
export type CreateLabApplicationBody = z.infer<typeof createLabApplicationBodySchema>;

/** What the applicant gets back: enough to show "received", nothing they could not already see. */
export const labApplicationReceiptSchema = z.object({
  id: idSchema,
  status: labApplicationStatusSchema,
  createdAt: timestampSchema,
});
export type LabApplicationReceipt = z.infer<typeof labApplicationReceiptSchema>;

/** An application as the admin sees it. */
export const labApplicationSchema = z.object({
  id: idSchema,
  labName: z.string(),
  nablCertNo: z.string(),
  validFrom: dateSchema,
  validTo: dateSchema,
  address: z.string(),
  city: z.string(),
  pincode: z.string(),
  contactName: z.string(),
  email: z.string(),
  phone: z.string(),
  gstin: z.string(),
  status: labApplicationStatusSchema,
  reviewNote: z.string().nullable(),
  reviewedByName: z.string().nullable(),
  reviewedAt: timestampSchema.nullable(),
  /** Set on approval. */
  labSiteId: idSchema.nullable(),
  applicationForm: fileRefSchema.nullable(),
  documents: z.array(fileRefSchema),
  createdAt: timestampSchema,
});
export type LabApplication = z.infer<typeof labApplicationSchema>;

/** `GET /admin/lab-applications` query. Oldest pending first. */
export const listLabApplicationsQuerySchema = pageQuerySchema.extend({
  status: labApplicationStatusSchema.optional(),
});
export type ListLabApplicationsQuery = z.infer<typeof listLabApplicationsQuerySchema>;

export const labApplicationListSchema = paginated(labApplicationSchema);
export type LabApplicationList = z.infer<typeof labApplicationListSchema>;

/** `POST /admin/lab-applications/:id/approve`. Only a `pending` application; otherwise `APPLICATION_ALREADY_REVIEWED`. */
export const approveLabApplicationBodySchema = z.object({
  note: longTextSchema.optional(),
});
export type ApproveLabApplicationBody = z.infer<typeof approveLabApplicationBodySchema>;

/** `POST /admin/lab-applications/:id/reject`. The note is sent to the applicant. */
export const rejectLabApplicationBodySchema = z.object({
  note: longTextSchema,
});
export type RejectLabApplicationBody = z.infer<typeof rejectLabApplicationBodySchema>;
