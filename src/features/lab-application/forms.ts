import { labBasicsSchema, type CreateLabApplicationBody, type LabBasics } from '@/contract';
import { contractResolver } from '@/lib/forms';

/** What the inputs of the lab application hold. Names match the request body; the files are sent first. */
export interface LabApplicationFormValues {
  labName: string;
  nablCertNo: string;
  validFrom: string;
  validTo: string;
  address: string;
  city: string;
  pincode: string;
  contactName: string;
  email: string;
  phone: string;
  gstin: string;
  /** The filled application PDF. */
  applicationForm: File | null;
  /** Certificates and other supporting documents. */
  documents: File[];
}

export const LAB_APPLICATION_DEFAULTS: LabApplicationFormValues = {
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
  applicationForm: null,
  documents: [],
};

export const LAB_BASICS_FIELDS = [
  'labName',
  'nablCertNo',
  'validFrom',
  'validTo',
  'address',
  'city',
  'pincode',
  'contactName',
  'email',
  'phone',
  'gstin',
] as const;

/** The typed fields of the application, as the contract's `labBasicsSchema` expects them. */
export function toLabBasics(values: LabApplicationFormValues) {
  return {
    labName: values.labName,
    nablCertNo: values.nablCertNo,
    validFrom: values.validFrom,
    validTo: values.validTo,
    address: values.address,
    city: values.city,
    pincode: values.pincode.trim(),
    contactName: values.contactName,
    email: values.email.trim(),
    phone: values.phone.replace(/[\s-]/g, ''),
    gstin: values.gstin,
  };
}

const basicsResolver = contractResolver(labBasicsSchema, toLabBasics);

/** The contract's rules for the typed fields, plus: the filled application PDF must be attached. */
export const labApplicationResolver: typeof basicsResolver = async (values, context, options) => {
  const result = await basicsResolver(values, context, options);
  if (values.applicationForm) return result;
  return {
    values: {},
    errors: {
      ...result.errors,
      applicationForm: { type: 'required', message: 'Attach the filled application PDF' },
    },
  };
};

/** The `POST /lab-applications` body once the files have been uploaded. */
export function toLabApplicationBody(
  basics: LabBasics,
  applicationFormFileId: string,
  documentFileIds: string[],
): CreateLabApplicationBody {
  return { ...basics, applicationFormFileId, documentFileIds };
}
