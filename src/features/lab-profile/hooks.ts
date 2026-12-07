'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateLabTestBody,
  SetLabBankAccountBody,
  SetLabHolidaysBody,
  SetLabSlotsBody,
  SetRequestFormSettingsBody,
  UpdateLabProfileBody,
} from '@/contract';
import { uploadFile } from '@/features/files/hooks';
import { callApi } from '@/lib/api';

const keys = {
  profile: ['lab', 'profile'] as const,
  tests: ['lab', 'tests'] as const,
  testsPage: (page: number) => ['lab', 'tests', page] as const,
  slots: ['lab', 'slots'] as const,
  holidays: ['lab', 'holidays'] as const,
  bankAccount: ['lab', 'bank-account'] as const,
};

/* ---------- profile ---------- */

export function useLabProfile() {
  return useQuery({ queryKey: keys.profile, queryFn: () => callApi('labProfileGet') });
}

/** Edit the address, hours or the accept-bookings switch. The answer is the fresh profile. */
export function useUpdateLabProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateLabProfileBody) => callApi('labProfileUpdate', { body }),
    onSuccess: (profile) => queryClient.setQueryData(keys.profile, profile),
  });
}

/** Upload a new request form PDF and make it the lab's template, or remove the template with `null`. */
export function useSetRequestForm() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (file: File | null) => {
      const fileId = file ? (await uploadFile('request_form_template', file)).id : null;
      return callApi('labRequestFormSet', { body: { fileId } });
    },
    onSuccess: (profile) => queryClient.setQueryData(keys.profile, profile),
  });
}

/**
 * The standard form (what buyers see and its questions; `fields: null` restores the default ones) and
 * the materials' own forms. `pdfs` are new PDFs by material name, uploaded first.
 */
export function useSetRequestFormSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, pdfs = {} }: { body: SetRequestFormSettingsBody; pdfs?: Readonly<Record<string, File>> }) => {
      const materials = [];
      for (const material of body.materials ?? []) {
        const file = pdfs[material.material];
        materials.push(file ? { ...material, pdfFileId: (await uploadFile('request_form_template', file)).id } : material);
      }
      return callApi('labRequestFormSettingsSet', { body: body.materials ? { ...body, materials } : body });
    },
    onSuccess: (profile) => queryClient.setQueryData(keys.profile, profile),
  });
}

/* ---------- tests ---------- */

export const TESTS_PAGE_SIZE = 50;

export function useLabTests(page: number) {
  return useQuery({
    queryKey: keys.testsPage(page),
    queryFn: () => callApi('labTestsList', { query: { page, pageSize: TESTS_PAGE_SIZE } }),
    placeholderData: keepPreviousData,
  });
}

/** After any change to the tests: the list, and the profile, whose bookability depends on priced tests. */
function useRefreshTests() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: keys.tests }),
      queryClient.invalidateQueries({ queryKey: keys.profile }),
    ]);
}

/** Add a test, or with `id` replace every field of an existing one. */
export function useSaveLabTest() {
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: CreateLabTestBody }) =>
      id ? callApi('labTestsUpdate', { params: { id }, body }) : callApi('labTestsCreate', { body }),
    onSuccess: refresh,
  });
}

export function useDeleteLabTest() {
  const refresh = useRefreshTests();
  return useMutation({
    mutationFn: (id: string) => callApi('labTestsDelete', { params: { id } }),
    onSuccess: refresh,
  });
}

/* ---------- slots and holidays ---------- */

export function useLabSlots() {
  return useQuery({ queryKey: keys.slots, queryFn: () => callApi('labSlotsGet') });
}

export function useSetLabSlots() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SetLabSlotsBody) => callApi('labSlotsSet', { body }),
    onSuccess: (slots) => queryClient.setQueryData(keys.slots, slots),
  });
}

export function useLabHolidays() {
  return useQuery({ queryKey: keys.holidays, queryFn: () => callApi('labHolidaysGet') });
}

export function useSetLabHolidays() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SetLabHolidaysBody) => callApi('labHolidaysSet', { body }),
    onSuccess: (holidays) => queryClient.setQueryData(keys.holidays, holidays),
  });
}

/* ---------- bank account ---------- */

export function useLabBankAccount() {
  return useQuery({ queryKey: keys.bankAccount, queryFn: () => callApi('labBankAccountGet') });
}

export function useSetLabBankAccount() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SetLabBankAccountBody) => callApi('labBankAccountSet', { body }),
    onSuccess: (answer) => queryClient.setQueryData(keys.bankAccount, answer),
  });
}
