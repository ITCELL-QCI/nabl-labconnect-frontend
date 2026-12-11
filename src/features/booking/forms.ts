import type { FieldError, Resolver } from 'react-hook-form';
import {
  DISPATCH_MODES,
  HAZARD_CLASSES,
  MAX_REQUEST_FORM_PDFS,
  MAX_SAMPLES_PER_BOOKING,
  SAMPLE_FIELD_KEYS,
  cancelBookingBodySchema,
  createBookingBodySchema,
  rejectBookingBodySchema,
  type CreateBookingBody,
  type SampleFieldRules,
  materialsOf,
  type DispatchMode,
  type FileRef,
  type FormField,
  type HazardClass,
  type LabDetail,
  type PublicTest,
  type RejectReason,
  type RequestFormAnswers,
} from '@/contract';
import { answerErrors, blankAnswers } from '@/features/request-form/answers';
import { contractResolver, textOrNull } from '@/lib/forms';

/* ---------- book a test ---------- */

/** How the buyer sends a sample's request form, when the lab offers both. */
export type RequestFormMethod = 'form' | 'pdf';

/** A sample's request form as the inputs hold it: filled PDFs, uploaded when picked, or online answers. */
export interface SampleRequestFormValues {
  method: RequestFormMethod;
  files: FileRef[];
  /** Answers to the lab's online form, by question id. */
  answers: RequestFormAnswers;
}

/** One sample of the booking form. */
export interface SampleFormValues {
  /** Stable within the form, for React keys only. */
  uid: string;
  name: string;
  grade: string;
  quantity: string;
  /** `materialKey` of the product its tests are on; empty until one is chosen. */
  material: string;
  /** The lab's tests chosen for it, all on `material`. */
  testIds: string[];
  requestForm: SampleRequestFormValues;
}

/** What the inputs of the booking form hold. Files are uploaded when picked. */
export interface BookingFormValues {
  samples: SampleFormValues[];
  hazardClass: HazardClass;
  dispatchMode: DispatchMode;
  requestedDate: string;
  notes: string;
  /** Optional extra documents, uploaded when picked. */
  documents: FileRef[];
}

export const BOOKING_FIELDS = ['hazardClass', 'dispatchMode', 'requestedDate', 'notes'] as const;

/** What the lab offers for one material: its tests, its PDF and/or its online form's questions. */
export interface MaterialOffer {
  key: string;
  name: string;
  tests: PublicTest[];
  pdf: FileRef | null;
  formFields: readonly FormField[] | null;
}

/** Every material of the lab's tests, each with its tests and the request form the lab asks for it. */
export function materialOffers(lab: Pick<LabDetail, 'materialForms' | 'tests'>): MaterialOffer[] {
  const forms = new Map(lab.materialForms.map((form) => [form.key, form]));
  return materialsOf(lab.tests).map((group) => {
    const form = forms.get(group.key);
    return {
      key: group.key,
      name: form?.material ?? group.name,
      tests: group.tests,
      pdf: form?.requestForm ?? null,
      formFields: form?.onlineForm?.fields ?? null,
    };
  });
}

/** Whether the lab asks for a request form for this material. */
export const needsRequestForm = (offer: MaterialOffer | undefined) => Boolean(offer?.pdf || offer?.formFields);

/** How a sample's request form is sent; null when the lab needs none. One choice is used as it is. */
export function requestFormMethodOf(offer: MaterialOffer | undefined, chosen: RequestFormMethod): RequestFormMethod | null {
  if (!offer) return null;
  if (offer.pdf && offer.formFields) return chosen;
  if (offer.formFields) return 'form';
  return offer.pdf ? 'pdf' : null;
}

let uidCounter = 0;
const nextUid = () => `s${Date.now().toString(36)}${(uidCounter += 1)}`;

/** A sample on `offer` with these tests, its request form blank. */
export function blankSample(offer?: MaterialOffer, testIds: readonly string[] = []): SampleFormValues {
  return {
    uid: nextUid(),
    name: '',
    grade: '',
    quantity: '',
    material: offer?.key ?? '',
    testIds: [...testIds],
    requestForm: { method: 'form', files: [], answers: blankAnswers(offer?.formFields ?? []) },
  };
}

/** The samples the form opens with: one per product of the tests picked on the lab page. */
export function initialSamples(offers: readonly MaterialOffer[], chosenTestIds: readonly string[]): SampleFormValues[] {
  const samples = offers.flatMap((offer) => {
    const ids = offer.tests.filter((test) => chosenTestIds.includes(test.id)).map((test) => test.id);
    return ids.length > 0 ? [blankSample(offer, ids)] : [];
  });
  return samples.length > 0 ? samples : [blankSample()];
}

export function bookingDefaults(requestedDate: string, samples: SampleFormValues[] = [blankSample()]): BookingFormValues {
  return { samples, hazardClass: 'none', dispatchMode: 'courier', requestedDate, notes: '', documents: [] };
}

/** What the form cannot know from its inputs. */
export interface BookingFormContext {
  labSiteId: string;
  offers: readonly MaterialOffer[];
  sampleFieldRules: SampleFieldRules;
  /** The lab's closed dates, `YYYY-MM-DD`. */
  holidays: readonly string[];
  /** Today in Asia/Kolkata, `YYYY-MM-DD`: the arrival date must be later. */
  today: string;
}

/** The `POST /bookings` body the inputs make. */
export function toBookingDraft(values: BookingFormValues, context: Pick<BookingFormContext, 'labSiteId' | 'offers'>): CreateBookingBody {
  return {
    labSiteId: context.labSiteId,
    samples: values.samples.map((sample) => {
      const offer = context.offers.find((candidate) => candidate.key === sample.material);
      const method = requestFormMethodOf(offer, sample.requestForm.method);
      return {
        name: sample.name,
        grade: textOrNull(sample.grade) ?? undefined,
        quantity: textOrNull(sample.quantity) ?? undefined,
        scopeLineIds: [...sample.testIds],
        requestForm: {
          fileIds: method === 'pdf' ? sample.requestForm.files.map((file) => file.id) : [],
          answers: method === 'form' ? sample.requestForm.answers : undefined,
        },
      };
    }),
    hazardClass: values.hazardClass,
    dispatchMode: values.dispatchMode,
    requestedDate: values.requestedDate,
    notes: textOrNull(values.notes) ?? undefined,
    documentFileIds: values.documents.map((file) => file.id),
  };
}

/** Problems with one sample the form can see before sending; empty when it is ready. */
export function sampleErrors(
  sample: SampleFormValues | undefined,
  offer: MaterialOffer | undefined,
  rules: SampleFieldRules,
): { name?: FieldError; grade?: FieldError; quantity?: FieldError; testIds?: FieldError; requestForm?: { files?: FieldError; answers?: Record<string, FieldError> } } {
  const errors: ReturnType<typeof sampleErrors> = {};
  const required = (message: string): FieldError => ({ type: 'required', message });
  if (!sample?.name.trim()) errors.name = required('Name the sample');
  for (const key of SAMPLE_FIELD_KEYS) {
    if (rules[key] === 'required' && !sample?.[key].trim()) errors[key] = required('This lab needs it');
  }
  if (!sample?.testIds.length) errors.testIds = required('Choose at least one test');
  const method = requestFormMethodOf(offer, sample?.requestForm.method ?? 'form');
  if (method === 'pdf' && !sample?.requestForm.files.length) {
    errors.requestForm = { files: required('Attach the lab’s request form, filled in') };
  }
  if (method === 'form' && offer?.formFields) {
    const answers = Object.fromEntries(
      Object.entries(answerErrors(offer.formFields, sample?.requestForm.answers ?? {})).map(([id, message]) => [id, { type: 'validate', message }]),
    );
    if (Object.keys(answers).length > 0) errors.requestForm = { answers };
  }
  return errors;
}

/** Field paths the API may name, so its messages land under the right input. */
export function bookingFieldPaths(values: Pick<BookingFormValues, 'samples'>, offers: readonly MaterialOffer[]): string[] {
  return [
    ...BOOKING_FIELDS,
    ...values.samples.flatMap((sample, i) => {
      const offer = offers.find((candidate) => candidate.key === sample.material);
      return [
        `samples.${i}.name`,
        `samples.${i}.grade`,
        `samples.${i}.quantity`,
        `samples.${i}.testIds`,
        `samples.${i}.requestForm.files`,
        `samples.${i}.requestForm.answers`,
        ...(offer?.formFields ?? []).map((field) => `samples.${i}.requestForm.answers.${field.id}`),
      ];
    }),
  ];
}

/** The API names a sample's tests `scopeLineIds` and its PDFs `fileIds`; the form calls them `testIds` and `files`. */
export function formPathOf(apiPath: string): string {
  return apiPath.replace(/\.scopeLineIds$/, '.testIds').replace(/\.requestForm\.fileIds$/, '.requestForm.files');
}

/**
 * The contract's rules, plus what the form can check early: an arrival date from tomorrow that is
 * not one of the lab's holidays, the fields the lab requires, and each sample's tests and request form.
 */
export function bookingResolver(context: BookingFormContext): Resolver<BookingFormValues, unknown, CreateBookingBody> {
  const inner = contractResolver(createBookingBodySchema, (values: BookingFormValues) => toBookingDraft(values, context));
  return async (values, ctx, options) => {
    const result = await inner(values, ctx, options);
    const extra: Record<string, unknown> = {};
    if (values.requestedDate && values.requestedDate <= context.today) {
      extra.requestedDate = { type: 'min', message: 'Pick an arrival date from tomorrow onwards.' };
    } else if (context.holidays.includes(values.requestedDate)) {
      extra.requestedDate = { type: 'validate', message: 'The lab is closed that day. Pick another date.' };
    }
    const samples: ReturnType<typeof sampleErrors>[] = [];
    values.samples.forEach((sample, i) => {
      const found = sampleErrors(sample, context.offers.find((offer) => offer.key === sample.material), context.sampleFieldRules);
      if (Object.keys(found).length > 0) samples[i] = found;
    });
    if (samples.length > 0) extra.samples = samples;
    if (Object.keys(extra).length === 0 && Object.keys(result.errors).length === 0) return result;
    const errors = { ...result.errors, ...extra };
    return { values: {}, errors } as Awaited<ReturnType<typeof inner>>;
  };
}

/** The `POST /bookings` body. */
export function toCreateBookingBody(draft: CreateBookingBody): CreateBookingBody {
  return draft;
}

/** The live estimate's input: each sample's test prices. */
export function samplePrices(values: Pick<BookingFormValues, 'samples'>, tests: readonly PublicTest[]): (number | null)[][] {
  const byId = new Map(tests.map((test) => [test.id, test]));
  return values.samples.map((sample) => sample.testIds.flatMap((id) => (byId.has(id) ? [byId.get(id)!.pricePaise] : [])));
}

/* ---------- auto-saved draft ---------- */

/** A question as the buyer saw it when answering; a change to any part means the answer no longer fits. */
type QuestionPrint = Pick<FormField, 'label' | 'type' | 'required'> & { options: string[] };

const printOf = (field: FormField): QuestionPrint => ({
  label: field.label,
  type: field.type,
  required: field.required,
  options: field.options ?? [],
});

/** Field by field: the draft comes back from `jsonb`, which does not keep the order of keys. */
function samePrint(saved: unknown, current: QuestionPrint): boolean {
  if (typeof saved !== 'object' || saved === null) return false;
  const q = saved as Record<string, unknown>;
  return (
    q.label === current.label &&
    q.type === current.type &&
    q.required === current.required &&
    Array.isArray(q.options) &&
    q.options.length === current.options.length &&
    q.options.every((option, i) => option === current.options[i])
  );
}

const isBlankAnswer = (answer: unknown) =>
  answer === undefined || (typeof answer === 'string' && answer.trim() === '') || (Array.isArray(answer) && answer.length === 0);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * What the booking form's draft holds: the common inputs, the uploaded documents and, per sample,
 * its typed fields, product, tests, chosen method, uploaded PDFs and each answer with its question.
 * Files are kept by reference only, never their bytes, so the draft stays small.
 */
export function toBookingDraftData(values: BookingFormValues, offers: readonly MaterialOffer[]): Record<string, unknown> {
  return {
    hazardClass: values.hazardClass,
    dispatchMode: values.dispatchMode,
    requestedDate: values.requestedDate,
    notes: values.notes,
    documents: values.documents ?? [],
    samples: (values.samples ?? []).map((sample) => {
      const offer = offers.find((candidate) => candidate.key === sample.material);
      const answers: Record<string, { answer: string | string[]; question: QuestionPrint }> = {};
      for (const field of offer?.formFields ?? []) {
        const answer = sample.requestForm?.answers[field.id];
        if (answer !== undefined && !isBlankAnswer(answer)) answers[field.id] = { answer, question: printOf(field) };
      }
      return {
        name: sample.name,
        grade: sample.grade,
        quantity: sample.quantity,
        material: sample.material,
        testIds: sample.testIds,
        method: sample.requestForm?.method ?? 'form',
        files: sample.requestForm?.files ?? [],
        answers,
      };
    }),
  };
}

/** A file reference of `kind` as a draft holds it, or null. */
function fileRefOf(value: unknown, kind: FileRef['kind']): FileRef | null {
  if (!isRecord(value)) return null;
  const { id, name, sizeBytes, contentType } = value;
  if (value.kind !== kind || typeof id !== 'string' || typeof name !== 'string' || typeof contentType !== 'string') return null;
  if (typeof sizeBytes !== 'number') return null;
  return { id, kind, name, sizeBytes, contentType };
}

const savedSamples = (data: Record<string, unknown>) => (Array.isArray(data.samples) ? data.samples.filter(isRecord) : []);

/** Ids of the uploaded files a booking draft refers to, to check they can still be used before it is restored. */
export function draftFileIds(data: unknown): string[] {
  if (!isRecord(data)) return [];
  const files = [
    ...savedSamples(data).flatMap((sample) => (Array.isArray(sample.files) ? sample.files.map((file: unknown) => fileRefOf(file, 'test_request_form')) : [])),
    ...(Array.isArray(data.documents) ? data.documents.map((doc: unknown) => fileRefOf(doc, 'booking_doc')) : []),
  ];
  return [...new Set(files.flatMap((file) => (file ? [file.id] : [])))];
}

export interface RestoredBookingDraft {
  values: BookingFormValues;
  /** Questions the buyer had answered that the lab has changed or removed since; their answers are left out. */
  changedQuestions: string[];
  /** Names of uploaded files that are gone or already used, to upload again. */
  lostFiles: string[];
}

/**
 * Fills the booking form from a saved draft. Only known inputs of the right type come back. Left out:
 * an arrival date that is no longer after today; tests the lab no longer offers; any answer whose
 * question the lab has changed (label, type, required or options) or removed since; and any uploaded
 * file not in `usableFiles` (gone, or already part of a booking).
 */
export function restoreBookingDraft(
  defaults: BookingFormValues,
  data: unknown,
  offers: readonly MaterialOffer[],
  today: string,
  usableFiles: ReadonlySet<string> = new Set(),
): RestoredBookingDraft {
  const values: BookingFormValues = { ...defaults, samples: defaults.samples.map((sample) => ({ ...sample })) };
  const changedQuestions: string[] = [];
  const lostFiles: string[] = [];
  if (!isRecord(data)) return { values, changedQuestions, lostFiles };
  const saved = data;
  /** The file if it can still be used; otherwise its name goes on the list to upload again. */
  const usable = (file: FileRef | null) => {
    if (file && !usableFiles.has(file.id)) lostFiles.push(file.name);
    return file && usableFiles.has(file.id) ? file : null;
  };

  if (typeof saved.notes === 'string') values.notes = saved.notes;
  if ((HAZARD_CLASSES as readonly unknown[]).includes(saved.hazardClass)) values.hazardClass = saved.hazardClass as HazardClass;
  if ((DISPATCH_MODES as readonly unknown[]).includes(saved.dispatchMode)) values.dispatchMode = saved.dispatchMode as DispatchMode;
  if (typeof saved.requestedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.requestedDate) && saved.requestedDate > today) {
    values.requestedDate = saved.requestedDate;
  }

  const samples = savedSamples(saved).slice(0, MAX_SAMPLES_PER_BOOKING).map((entry) => {
    const offer = offers.find((candidate) => candidate.key === entry.material);
    const sample = blankSample(offer);
    for (const key of ['name', 'grade', 'quantity'] as const) if (typeof entry[key] === 'string') sample[key] = entry[key];
    if (offer && Array.isArray(entry.testIds)) {
      sample.testIds = entry.testIds.filter((id): id is string => typeof id === 'string' && offer.tests.some((test) => test.id === id));
    }
    if (entry.method === 'form' || entry.method === 'pdf') sample.requestForm.method = entry.method;
    sample.requestForm.files = (Array.isArray(entry.files) ? entry.files : [])
      .flatMap((file: unknown) => usable(fileRefOf(file, 'test_request_form')) ?? [])
      .slice(0, MAX_REQUEST_FORM_PDFS);
    const fields = new Map((offer?.formFields ?? []).map((field) => [field.id, field]));
    for (const [id, answered] of Object.entries(isRecord(entry.answers) ? entry.answers : {})) {
      const { answer, question } = (isRecord(answered) ? answered : {}) as { answer?: unknown; question?: { label?: unknown } };
      const field = fields.get(id);
      const fits =
        field !== undefined &&
        samePrint(question, printOf(field)) &&
        (typeof answer === 'string' || (Array.isArray(answer) && answer.every((a) => typeof a === 'string'))) &&
        Object.keys(answerErrors([field], { [id]: answer as string | string[] })).length === 0;
      if (fits) {
        sample.requestForm.answers[id] = answer as string | string[];
      } else {
        const label = field?.label ?? (typeof question?.label === 'string' ? question.label : id);
        changedQuestions.push(offer ? `${label} (${offer.name})` : label);
      }
    }
    return sample;
  });
  if (samples.length > 0) values.samples = samples;
  const documents = Array.isArray(saved.documents) ? saved.documents.map((doc: unknown) => fileRefOf(doc, 'booking_doc')) : [];
  values.documents = documents.flatMap((doc) => usable(doc) ?? []).slice(0, 10);
  return { values, changedQuestions, lostFiles };
}

/* ---------- reject ---------- */

export interface RejectFormValues {
  reason: RejectReason;
  note: string;
}

export const REJECT_DEFAULTS: RejectFormValues = { reason: 'no_capacity', note: '' };

export const rejectResolver = contractResolver(rejectBookingBodySchema, (values: RejectFormValues) => ({
  reason: values.reason,
  note: textOrNull(values.note) ?? undefined,
}));

/* ---------- cancel ---------- */

export interface CancelFormValues {
  reason: string;
}

export const cancelResolver = contractResolver(cancelBookingBodySchema, (values: CancelFormValues) => ({ reason: values.reason }));
