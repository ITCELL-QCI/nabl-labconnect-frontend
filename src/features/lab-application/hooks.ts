'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LabApplication, LabApplicationStatus, LabBasics } from '@/contract';
import { uploadFile } from '@/features/files/hooks';
import { callApi } from '@/lib/api';
import { toLabApplicationBody } from './forms';

const keys = {
  template: ['lab-applications', 'template'] as const,
  all: ['admin', 'lab-applications'] as const,
  list: (status: LabApplicationStatus | undefined, page: number) => ['admin', 'lab-applications', 'list', status ?? 'all', page] as const,
  one: (id: string) => ['admin', 'lab-applications', 'one', id] as const,
};

/** Link to the platform's application PDF, or `template: null` when the admin has not uploaded one. */
export function useLabApplicationTemplate() {
  return useQuery({ queryKey: keys.template, queryFn: () => callApi('labApplicationTemplate') });
}

/** Uploads the filled PDF and the supporting documents, then submits the application that references them. */
export function useSubmitLabApplication() {
  return useMutation({
    mutationFn: async (input: { basics: LabBasics; applicationForm: File; documents: readonly File[] }) => {
      const form = await uploadFile('application_form', input.applicationForm);
      const documents = [];
      for (const file of input.documents) documents.push(await uploadFile('application_doc', file));
      return callApi('labApplicationCreate', {
        body: toLabApplicationBody(input.basics, form.id, documents.map((d) => d.id)),
      });
    },
  });
}

export const APPLICATIONS_PAGE_SIZE = 20;

/** The admin's list. The API puts the oldest pending application first. */
export function useLabApplications(status: LabApplicationStatus | undefined, page: number) {
  return useQuery({
    queryKey: keys.list(status, page),
    queryFn: () => callApi('adminLabApplicationsList', { query: { status, page, pageSize: APPLICATIONS_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
}

export function useLabApplication(id: string) {
  return useQuery({
    queryKey: keys.one(id),
    queryFn: () => callApi('adminLabApplicationGet', { params: { id } }),
  });
}

/** Approve or reject. The answer replaces the cached application and the lists are fetched again. */
export function useReviewLabApplication() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; decision: 'approve'; note?: string } | { id: string; decision: 'reject'; note: string }) =>
      input.decision === 'approve'
        ? callApi('adminLabApplicationApprove', { params: { id: input.id }, body: { note: input.note } })
        : callApi('adminLabApplicationReject', { params: { id: input.id }, body: { note: input.note } }),
    onSuccess: (application: LabApplication) => {
      queryClient.setQueryData(keys.one(application.id), application);
      return queryClient.invalidateQueries({ queryKey: keys.all });
    },
  });
}
