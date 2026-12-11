'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';
import type { UploadReportBody } from '@/contract';
import { useBookingUpdate, useRefreshBooking } from '@/features/booking/hooks';
import { type OpenMode, uploadFile, useOpenLink } from '@/features/files/hooks';
import { callApi } from '@/lib/api';
import { sha256Hex } from '@/lib/sha256';

export const reportKeys = {
  verify: (ulr: string) => ['verify', ulr] as const,
  shared: (token: string) => ['shared', token] as const,
};

/** Uploads the PDF, then attaches it to the booking as a draft report. Answers with the booking. */
export function useUploadReport() {
  return useBookingUpdate(async (input: { id: string; body: Omit<UploadReportBody, 'fileId'>; file: File }) => {
    const file = await uploadFile('report_pdf', input.file);
    return callApi('bookingReportUpload', { params: { id: input.id }, body: { ...input.body, fileId: file.id } });
  });
}

/** Uploads the corrected PDF and issues the next version of a released report. */
export function useAmendReport() {
  const refresh = useRefreshBooking();
  return useMutation({
    mutationFn: async (input: { bookingId: string; reportId: string; reason: string; file: File }) => {
      const file = await uploadFile('report_pdf', input.file);
      return callApi('reportAmend', { params: { id: input.reportId }, body: { fileId: file.id, reason: input.reason } });
    },
    onSettled: (_report, _error, input) => refresh(input.bookingId),
  });
}

/** Views a report PDF in a new tab, or downloads it, through its short-lived link. */
export function useOpenReport() {
  const { open, isOpening } = useOpenLink();
  const openReport = useCallback(
    (reportId: string, mode: OpenMode = 'view') => open(reportId, () => callApi('reportDownload', { params: { id: reportId } }), mode),
    [open],
  );
  return { open: openReport, isOpening };
}

export function useCreateShareLink() {
  const refresh = useRefreshBooking();
  return useMutation({
    mutationFn: (input: { bookingId: string; reportId: string; expiresInDays: number }) =>
      callApi('reportShareLinkCreate', { params: { id: input.reportId }, body: { expiresInDays: input.expiresInDays } }),
    onSuccess: (_link, input) => refresh(input.bookingId),
  });
}

export function useRevokeShareLink() {
  const refresh = useRefreshBooking();
  return useMutation({
    mutationFn: (input: { bookingId: string; linkId: string }) => callApi('shareLinkRevoke', { params: { id: input.linkId } }),
    onSettled: (_ok, _error, input) => refresh(input.bookingId),
  });
}

/** What anyone may know about a ULR. Not retried: a 404 is an answer, not a hiccup. */
export function useVerify(ulr: string | null) {
  return useQuery({
    queryKey: reportKeys.verify(ulr ?? ''),
    queryFn: () => callApi('verifyReport', { params: { ulr: ulr ?? '' } }),
    enabled: Boolean(ulr),
    retry: false,
  });
}

/** Hashes the chosen PDF in the browser and sends only the hash. */
export function useVerifyHash() {
  return useMutation({
    mutationFn: async (input: { ulr: string; file: File }) => {
      const sha256 = await sha256Hex(input.file);
      const result = await callApi('verifyReportHash', { params: { ulr: input.ulr }, body: { sha256 } });
      return { ...result, sha256 };
    },
  });
}

/** The report behind a share link. */
export function useSharedReport(token: string) {
  return useQuery({
    queryKey: reportKeys.shared(token),
    queryFn: () => callApi('sharedReport', { params: { token } }),
    retry: false,
  });
}
