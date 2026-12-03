import { createAdminLabBodySchema } from '@/contract';
import { toLabBasics, type LabApplicationFormValues } from '@/features/lab-application/forms';
import { contractResolver } from '@/lib/forms';

/** What the admin types to create a lab: the same basics a lab sends with its application, without the files. */
export type CreateLabFormValues = Omit<LabApplicationFormValues, 'applicationForm' | 'documents'>;

export const CREATE_LAB_DEFAULTS: CreateLabFormValues = {
  labName: '',
  nablCertNo: '',
  validFrom: '',
  validTo: '',
  address: '',
  city: '',
  pincode: '',
  contactName: '',
  email: '',
  phone: '',
  gstin: '',
};

/** The `POST /admin/labs` body, checked with the contract's schema. */
export function toCreateLabBody(values: CreateLabFormValues) {
  return toLabBasics({ ...values, applicationForm: null, documents: [] });
}

export const createLabResolver = contractResolver(createAdminLabBodySchema, toCreateLabBody);
