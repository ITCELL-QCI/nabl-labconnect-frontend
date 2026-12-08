// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Files. Every upload goes through `POST /files` first; other request bodies
 * then reference the stored file by id (`...FileId` / `...FileIds`).
 *
 * `POST /files` is `multipart/form-data` with two parts:
 * - `file`: the binary (one file per request)
 * - `kind`: one of `FILE_KINDS`
 *
 * A file belongs to whoever uploaded it until another request attaches it to an
 * application, lab, booking, intake or report. Until then the uploader may delete
 * it (`DELETE /files/:id`); the sweep deletes it after `PENDING_UPLOAD_TTL_DAYS`. A referenced id that does not
 * exist, has the wrong kind, or was uploaded by someone else is refused with
 * `INVALID_FILE_REFERENCE`.
 *
 * Callers without a session may upload only `application_form` and
 * `application_doc` (the public lab application); every other kind needs a login:
 * - buyer: `test_request_form`, `booking_doc`
 * - lab: `request_form_template`, `intake_photo`, `report_pdf`
 * - admin: `lab_application_template`
 */
import { z } from 'zod';
import { fileKindSchema, fileRefSchema, idSchema, signedLinkSchema, timestampSchema } from './common';
import { DRAFT_TTL_DAYS } from './drafts';
import type { FileKind } from './enums';

/** Name of the multipart part that carries the binary. */
export const FILE_UPLOAD_FIELD = 'file';
/** Largest accepted upload: 10 MiB. Larger files are refused with `FILE_TOO_LARGE`. */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const PDF_CONTENT_TYPES = ['application/pdf'] as const;
export const IMAGE_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

/** Content types accepted per kind. Anything else is refused with `UNSUPPORTED_FILE_TYPE`. */
export const FILE_KIND_CONTENT_TYPES: Record<FileKind, readonly string[]> = {
  application_form: PDF_CONTENT_TYPES,
  application_doc: [...PDF_CONTENT_TYPES, ...IMAGE_CONTENT_TYPES],
  request_form_template: PDF_CONTENT_TYPES,
  test_request_form: PDF_CONTENT_TYPES,
  booking_doc: [...PDF_CONTENT_TYPES, ...IMAGE_CONTENT_TYPES],
  intake_photo: IMAGE_CONTENT_TYPES,
  report_pdf: PDF_CONTENT_TYPES,
  lab_application_template: PDF_CONTENT_TYPES,
};

/**
 * How many of a user's uploads may wait, not yet attached to anything, at once. One more upload is
 * refused with `RATE_LIMITED` until some are used or deleted (`DELETE /files/:id`).
 */
export const MAX_PENDING_UPLOADS = 100;
/**
 * Uploads still not attached after this many days are deleted by the sweep. As long as drafts last,
 * so a draft never points at a file that is gone because of its age.
 */
export const PENDING_UPLOAD_TTL_DAYS = DRAFT_TTL_DAYS;

/** Kinds a caller without a session may upload. */
export const PUBLIC_FILE_KINDS = ['application_form', 'application_doc'] as const satisfies readonly FileKind[];

/** The non-binary parts of the `POST /files` form. */
export const uploadFileBodySchema = z.object({
  kind: fileKindSchema,
});
export type UploadFileBody = z.infer<typeof uploadFileBodySchema>;

/** `POST /files` response. Use `id` in later request bodies. */
export const uploadedFileSchema = fileRefSchema.extend({
  /** Hex SHA-256 of the stored bytes. */
  sha256: z.string(),
  createdAt: timestampSchema,
});
export type UploadedFile = z.infer<typeof uploadedFileSchema>;

/**
 * `GET /files/:id` response: the file's details and a short-lived download link.
 * Allowed for the uploader, for the parties of the booking or application the
 * file is attached to, and for the admin. A lab's request form template is
 * readable by any logged-in user. Report PDFs are not served here: use
 * `GET /reports/:id/download`.
 */
export const fileLinkSchema = fileRefSchema.extend({
  createdAt: timestampSchema,
  /** True once the file is part of an application, lab, booking, intake or report; it can no longer be used again. */
  attached: z.boolean(),
  download: signedLinkSchema,
});
export type FileLink = z.infer<typeof fileLinkSchema>;

/** A list of file ids in a request body. */
export const fileIdsSchema = z.array(idSchema).max(10);
