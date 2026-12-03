/**
 * Uploading a report PDF, amending a released one, and making a share link. The PDF is uploaded
 * first (`POST /files`, kind `report_pdf`); the request then references it, so the typed fields
 * are validated with the contract schema without `fileId`, and the file is checked separately.
 */
import type { FieldError, Path, Resolver } from 'react-hook-form';
import {
  DEFAULT_SHARE_LINK_DAYS,
  amendReportBodySchema,
  createShareLinkBodySchema,
  uploadReportBodySchema,
} from '@/contract';
import { contractResolver, numberOrUndefined } from '@/lib/forms';

/** `all` or the id of the one sample the PDF covers. */
export type CoverageChoice = 'all' | (string & {});

export interface UploadReportFormValues {
  confirmedCode: string;
  confirmedBatchNo: string;
  sampleId: CoverageChoice;
  ulr: string;
  file: File | null;
}

export const UPLOAD_REPORT_DEFAULTS: UploadReportFormValues = {
  confirmedCode: '',
  confirmedBatchNo: '',
  sampleId: 'all',
  ulr: '',
  file: null,
};

export const UPLOAD_REPORT_FIELDS = [
  'confirmedCode',
  'confirmedBatchNo',
  'sampleId',
  'ulr',
  'file',
] as const satisfies readonly Path<UploadReportFormValues>[];

/** Business errors the API answers about one input. */
export const REPORT_ERROR_FIELDS = {
  BOOKING_CODE_MISMATCH: 'confirmedCode',
  BATCH_MISMATCH: 'confirmedBatchNo',
  DUPLICATE_ULR: 'ulr',
  INVALID_FILE_REFERENCE: 'file',
  UNSUPPORTED_FILE_TYPE: 'file',
  FILE_TOO_LARGE: 'file',
} as const satisfies Record<string, Path<UploadReportFormValues>>;

export function toUploadReportBody(values: UploadReportFormValues) {
  return {
    confirmedCode: values.confirmedCode,
    confirmedBatchNo: values.confirmedBatchNo,
    sampleId: values.sampleId === 'all' ? null : values.sampleId,
    ulr: values.ulr,
  };
}

const FILE_MISSING: FieldError = { type: 'required', message: 'Choose the signed report PDF' };

/** Adds "choose a file" to a resolver whose schema does not know about the file. */
function withFile<V extends { file: File | null }, B>(resolver: Resolver<V, unknown, B>): Resolver<V, unknown, B> {
  return async (values, context, options) => {
    const result = await resolver(values, context, options);
    if (values.file) return result;
    return { values: {}, errors: { ...result.errors, file: FILE_MISSING } } as Awaited<ReturnType<typeof resolver>>;
  };
}

export const uploadReportResolver = withFile(
  contractResolver(uploadReportBodySchema.omit({ fileId: true }), toUploadReportBody),
);

/* ---------- amendment ---------- */

export interface AmendReportFormValues {
  /** The released version being replaced. */
  reportId: string;
  reason: string;
  file: File | null;
}

export const AMEND_REPORT_FIELDS = ['reason', 'file'] as const satisfies readonly Path<AmendReportFormValues>[];

export const amendReportResolver = withFile(
  contractResolver(amendReportBodySchema.omit({ fileId: true }), (values: AmendReportFormValues) => ({ reason: values.reason })),
);

/* ---------- share link ---------- */

export interface ShareLinkFormValues {
  expiresInDays: string;
}

export const SHARE_LINK_DEFAULTS: ShareLinkFormValues = { expiresInDays: String(DEFAULT_SHARE_LINK_DAYS) };

export const shareLinkResolver = contractResolver(createShareLinkBodySchema, (values: ShareLinkFormValues) => ({
  expiresInDays: numberOrUndefined(values.expiresInDays),
}));

/** The page a share link opens on this web app. */
export function shareUrl(origin: string, token: string): string {
  return `${origin.replace(/\/+$/, '')}/shared/${encodeURIComponent(token)}`;
}
