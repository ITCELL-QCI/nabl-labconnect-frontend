import type { FieldError, FieldValues, Resolver } from 'react-hook-form';
import {
  DISPATCH_MODES,
  HAZARD_CLASSES,
  cancelBookingBodySchema,
  counterBookingBodySchema,
  createBookingBodySchema,
  rejectBookingBodySchema,
  type CreateBookingBody,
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
import { contractResolver, numberOrUndefined, textOrNull } from '@/lib/forms';

/* ---------- book a test ---------- */

/** How the buyer sends a material's request form, when the lab offers both. */
export type RequestFormMethod = 'form' | 'pdf';

/** What the buyer fills in for one material: its request form, as a filled PDF or online answers. */
export interface MaterialFormValues {
  /** `materialKey` of the material. */
  key: string;
  method: RequestFormMethod;
  /** The lab's request PDF, filled in: uploaded as soon as it is picked. */
  file: FileRef | null;
  /** Answers to the lab's online form, by question id. */
  answers: RequestFormAnswers;
}

/** What the inputs of the booking form hold. Names match the request body; files are uploaded when picked. */
export interface BookingFormValues {
  itemName: string;
  grade: string;
  batchNo: string;
  sampleCount: string;
  qtyPerSample: string;
  hazardClass: HazardClass;
  dispatchMode: DispatchMode;
  requestedDate: string;
  slotId: string;
  notes: string;
  /** One per material of the chosen tests, in the order of `materialOffers`. */
  requestForms: MaterialFormValues[];
  /** Optional extra documents, uploaded when picked. */
  documents: FileRef[];
}

export const BOOKING_FIELDS = [
  'itemName',
  'grade',
  'batchNo',
  'sampleCount',
  'qtyPerSample',
  'hazardClass',
  'dispatchMode',
  'requestedDate',
  'slotId',
  'notes',
] as const;

/** What the lab offers for one material of the chosen tests: its PDF and/or its online form's questions. */
export interface MaterialOffer {
  key: string;
  name: string;
  /** The chosen tests on this material. */
  tests: string[];
  pdf: FileRef | null;
  formFields: readonly FormField[] | null;
}

/** The materials of the chosen tests, each with the request form the lab asks for it. */
export function materialOffers(lab: Pick<LabDetail, 'materialForms'>, lines: readonly PublicTest[]): MaterialOffer[] {
  const forms = new Map(lab.materialForms.map((form) => [form.key, form]));
  return materialsOf(lines).map((group) => {
    const form = forms.get(group.key);
    return {
      key: group.key,
      name: form?.material ?? group.name,
      tests: group.tests.map((test) => test.parameter),
      pdf: form?.requestForm ?? null,
      formFields: form?.onlineForm?.fields ?? null,
    };
  });
}

/** How a material's request form is sent; null when the lab needs none. One choice is used as it is. */
export function requestFormMethodOf(offer: MaterialOffer | undefined, chosen: RequestFormMethod): RequestFormMethod | null {
  if (!offer) return null;
  if (offer.pdf && offer.formFields) return chosen;
  if (offer.formFields) return 'form';
  return offer.pdf ? 'pdf' : null;
}

/** Field paths the API may name for the request forms, so its messages land under the right input. */
export function requestFormFieldPaths(offers: readonly MaterialOffer[]): string[] {
  return offers.flatMap((offer, i) => [
    `requestForms.${i}.answers`,
    ...(offer.formFields ?? []).map((f) => `requestForms.${i}.answers.${f.id}`),
  ]);
}

const blankMaterialForm = (offer: MaterialOffer): MaterialFormValues => ({
  key: offer.key,
  method: 'form',
  file: null,
  answers: blankAnswers(offer.formFields ?? []),
});

export function bookingDefaults(requestedDate: string, offers: readonly MaterialOffer[] = []): BookingFormValues {
  return {
    itemName: '',
    grade: '',
    batchNo: '',
    sampleCount: '1',
    qtyPerSample: '',
    hazardClass: 'none',
    dispatchMode: 'courier',
    requestedDate,
    slotId: '',
    notes: '',
    requestForms: offers.map(blankMaterialForm),
    documents: [],
  };
}

/** What the form cannot know from its inputs. */
export interface BookingFormContext {
  labSiteId: string;
  scopeLineIds: readonly string[];
  offers: readonly MaterialOffer[];
  /** Today in Asia/Kolkata, `YYYY-MM-DD`: the arrival date must be later. */
  today: string;
}

/** `POST /bookings` but for the slot hold, which `toCreateBookingBody` adds. */
export function toBookingDraft(
  values: BookingFormValues,
  context: Pick<BookingFormContext, 'labSiteId' | 'scopeLineIds'> & Partial<Pick<BookingFormContext, 'offers'>>,
) {
  const offers = context.offers ?? [];
  return {
    labSiteId: context.labSiteId,
    scopeLineIds: [...context.scopeLineIds],
    itemName: values.itemName,
    grade: textOrNull(values.grade) ?? undefined,
    batchNo: values.batchNo,
    sampleCount: numberOrUndefined(values.sampleCount),
    qtyPerSample: textOrNull(values.qtyPerSample) ?? undefined,
    hazardClass: values.hazardClass,
    dispatchMode: values.dispatchMode,
    requestedDate: values.requestedDate,
    slotId: values.slotId,
    notes: textOrNull(values.notes) ?? undefined,
    // One entry per material, in the same order as the inputs, so the API's paths match them.
    requestForms: offers.map((offer, i) => {
      const form = values.requestForms[i];
      const method = requestFormMethodOf(offer, form?.method ?? 'form');
      if (method === 'pdf') return { material: offer.name, fileId: form?.file?.id };
      return { material: offer.name, answers: method === 'form' ? (form?.answers ?? {}) : undefined };
    }),
    documentFileIds: values.documents.map((file) => file.id),
  };
}

/** Problems with one material's request form, as the form shows them; empty when it is ready to send. */
export function materialFormErrors(
  offer: MaterialOffer,
  form: MaterialFormValues | undefined,
): { file?: FieldError; answers?: Record<string, FieldError> } {
  const method = requestFormMethodOf(offer, form?.method ?? 'form');
  if (method === 'pdf' && !form?.file) {
    return { file: { type: 'required', message: 'Attach the lab’s request form, filled in' } };
  }
  if (method === 'form' && offer.formFields) {
    const answers = Object.fromEntries(
      Object.entries(answerErrors(offer.formFields, form?.answers ?? {})).map(([id, message]) => [
        id,
        { type: 'validate', message },
      ]),
    );
    if (Object.keys(answers).length > 0) return { answers };
  }
  return {};
}

/**
 * The contract's rules for the typed fields, plus what the form can check early: the arrival date
 * is tomorrow or later, and each material's request form is attached or answered, as the buyer chose.
 */
export function bookingResolver(context: BookingFormContext): Resolver<BookingFormValues, unknown, CreateBookingBody> {
  const inner = contractResolver(createBookingBodySchema, (values: BookingFormValues) => toBookingDraft(values, context));
  return async (values, ctx, options) => {
    const result = await inner(values, ctx, options);
    const extra: Record<string, unknown> = {};
    if (values.requestedDate && values.requestedDate <= context.today && !('requestedDate' in result.errors)) {
      extra.requestedDate = { type: 'min', message: 'Pick an arrival date from tomorrow onwards.' };
    }
    const forms: ReturnType<typeof materialFormErrors>[] = [];
    context.offers.forEach((offer, i) => {
      const found = materialFormErrors(offer, values.requestForms[i]);
      if (found.file || found.answers) forms[i] = found;
    });
    if (forms.length > 0) extra.requestForms = forms;
    if (Object.keys(extra).length === 0) return result;
    return { values: {}, errors: { ...result.errors, ...extra } } as Awaited<ReturnType<typeof inner>>;
  };
}

/** The `POST /bookings` body with the slot hold, if there is one. */
export function toCreateBookingBody(draft: CreateBookingBody, extras: { slotHoldId?: string | null }): CreateBookingBody {
  return { ...draft, slotHoldId: extras.slotHoldId ?? undefined };
}

/* ---------- auto-saved draft ---------- */

/** Typed inputs a booking draft keeps. The slot and its hold are never kept; uploaded files are, by reference. */
const DRAFT_TEXT_KEYS = ['itemName', 'grade', 'batchNo', 'sampleCount', 'qtyPerSample', 'notes'] as const;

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
 * What the booking form's draft holds: the typed inputs, the uploaded documents and, by material,
 * the chosen method, the uploaded PDF and each answer with its question. Files are kept by
 * reference only, never their bytes, so the draft stays small.
 */
export function toBookingDraftData(values: BookingFormValues, offers: readonly MaterialOffer[]): Record<string, unknown> {
  const requestForms: Record<
    string,
    { method: RequestFormMethod; file: FileRef | null; answers: Record<string, { answer: string | string[]; question: QuestionPrint }> }
  > = {};
  offers.forEach((offer, i) => {
    const form = values.requestForms[i];
    if (!form) return;
    const answers: Record<string, { answer: string | string[]; question: QuestionPrint }> = {};
    for (const field of offer.formFields ?? []) {
      const answer = form.answers[field.id];
      if (answer !== undefined && !isBlankAnswer(answer)) answers[field.id] = { answer, question: printOf(field) };
    }
    requestForms[offer.key] = { method: form.method, file: form.file ?? null, answers };
  });
  return {
    ...Object.fromEntries(DRAFT_TEXT_KEYS.map((key) => [key, values[key]])),
    hazardClass: values.hazardClass,
    dispatchMode: values.dispatchMode,
    requestedDate: values.requestedDate,
    requestForms,
    documents: values.documents ?? [],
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

/** Ids of the uploaded files a booking draft refers to, to check they can still be used before it is restored. */
export function draftFileIds(data: unknown): string[] {
  if (!isRecord(data)) return [];
  const forms = isRecord(data.requestForms) ? Object.values(data.requestForms) : [];
  const files = [
    ...forms.map((entry) => (isRecord(entry) ? fileRefOf(entry.file, 'test_request_form') : null)),
    ...(Array.isArray(data.documents) ? data.documents.map((doc: unknown) => fileRefOf(doc, 'booking_doc')) : []),
  ];
  return [...new Set(files.flatMap((file) => (file ? [file.id] : [])))];
}

export interface RestoredBookingDraft {
  values: BookingFormValues;
  /**
   * Questions the buyer had answered that the lab has changed or removed since; their answers are
   * left out. With several materials each is followed by its material.
   */
  changedQuestions: string[];
  /** Names of uploaded files that are gone or already used, to upload again. */
  lostFiles: string[];
}

/**
 * Fills the booking form from a saved draft. Only known inputs of the right type come back. Left out:
 * an arrival date that is no longer after today; any answer whose question the lab has changed
 * (label, type, required or options) or removed since, so that question starts empty again; and any
 * uploaded file not in `usableFiles` (gone, or already part of a booking).
 */
export function restoreBookingDraft(
  defaults: BookingFormValues,
  data: unknown,
  offers: readonly MaterialOffer[],
  today: string,
  usableFiles: ReadonlySet<string> = new Set(),
): RestoredBookingDraft {
  const values: BookingFormValues = {
    ...defaults,
    requestForms: defaults.requestForms.map((form) => ({ ...form, answers: { ...form.answers } })),
  };
  const changedQuestions: string[] = [];
  const lostFiles: string[] = [];
  if (!isRecord(data)) return { values, changedQuestions, lostFiles };
  const saved = data;
  /** The file if it can still be used; otherwise its name goes on the list to upload again. */
  const usable = (file: FileRef | null) => {
    if (file && !usableFiles.has(file.id)) lostFiles.push(file.name);
    return file && usableFiles.has(file.id) ? file : null;
  };

  for (const key of DRAFT_TEXT_KEYS) {
    if (typeof saved[key] === 'string') values[key] = saved[key];
  }
  if ((HAZARD_CLASSES as readonly unknown[]).includes(saved.hazardClass)) values.hazardClass = saved.hazardClass as HazardClass;
  if ((DISPATCH_MODES as readonly unknown[]).includes(saved.dispatchMode)) values.dispatchMode = saved.dispatchMode as DispatchMode;
  if (typeof saved.requestedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(saved.requestedDate) && saved.requestedDate > today) {
    values.requestedDate = saved.requestedDate;
  }

  const savedForms = isRecord(saved.requestForms) ? saved.requestForms : {};
  offers.forEach((offer, i) => {
    const entry = savedForms[offer.key];
    const form = values.requestForms[i];
    if (!isRecord(entry) || !form) return;
    if (entry.method === 'form' || entry.method === 'pdf') form.method = entry.method;
    form.file = usable(fileRefOf(entry.file, 'test_request_form'));
    const fields = new Map((offer.formFields ?? []).map((field) => [field.id, field]));
    for (const [id, answered] of Object.entries(isRecord(entry.answers) ? entry.answers : {})) {
      const { answer, question } = (isRecord(answered) ? answered : {}) as { answer?: unknown; question?: { label?: unknown } };
      const field = fields.get(id);
      const fits =
        field !== undefined &&
        samePrint(question, printOf(field)) &&
        (typeof answer === 'string' || (Array.isArray(answer) && answer.every((a) => typeof a === 'string'))) &&
        Object.keys(answerErrors([field], { [id]: answer as string | string[] })).length === 0;
      if (fits) {
        form.answers[id] = answer as string | string[];
      } else {
        const label = field?.label ?? (typeof question?.label === 'string' ? question.label : id);
        changedQuestions.push(offers.length > 1 ? `${label} (${offer.name})` : label);
      }
    }
  });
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

/* ---------- counter ---------- */

/**
 * A rupee amount that may be negative ("-250", "+1,000.50") as integer paise; 0 when left empty.
 * Anything that is not an amount becomes NaN, which the schema then refuses.
 */
export function signedRupeesToPaise(value: string | null | undefined): number {
  const text = (value ?? '').replace(/[,\s₹]/g, '').replace('−', '-');
  if (text === '') return 0;
  const match = /^([+-]?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return Number.NaN;
  const paise = Number(match[2]) * 100 + Number((match[3] ?? '').padEnd(2, '0'));
  return match[1] === '-' && paise !== 0 ? -paise : paise;
}

/** Names match the request body. */
export interface CounterFormValues {
  /** New arrival date; empty keeps the requested one. */
  proposedDate: string;
  /** Rupees added to (or, negative, taken off) the tests amount of the whole booking, as typed. */
  priceAdjustmentPaise: string;
  /** New quantity per sample; empty keeps the requested one. */
  proposedQtyPerSample: string;
  note: string;
}

export const COUNTER_FIELDS = ['proposedDate', 'priceAdjustmentPaise', 'proposedQtyPerSample', 'note'] as const;
export const COUNTER_DEFAULTS: CounterFormValues = { proposedDate: '', priceAdjustmentPaise: '', proposedQtyPerSample: '', note: '' };

export function toCounterBody(values: CounterFormValues) {
  return {
    proposedDate: values.proposedDate || undefined,
    priceAdjustmentPaise: signedRupeesToPaise(values.priceAdjustmentPaise),
    proposedQtyPerSample: textOrNull(values.proposedQtyPerSample) ?? undefined,
    note: values.note,
  };
}

/**
 * Moves a message the schema attaches to the body as a whole (path `[]`, e.g. the counter's
 * "change something" rule) to `errors.root`, where a form can show it.
 */
function withRootError<V extends FieldValues, B>(resolver: Resolver<V, unknown, B>): Resolver<V, unknown, B> {
  return async (values, context, options) => {
    const result = await resolver(values, context, options);
    const errors = result.errors as Record<string, FieldError | undefined>;
    const whole = errors[''];
    if (!whole) return result;
    const rest = { ...errors };
    delete rest[''];
    return { values: {}, errors: { ...rest, root: whole } } as typeof result;
  };
}

export const counterResolver = withRootError(contractResolver(counterBookingBodySchema, toCounterBody));

/* ---------- cancel ---------- */

export interface CancelFormValues {
  reason: string;
}

export const cancelResolver = contractResolver(cancelBookingBodySchema, (values: CancelFormValues) => ({ reason: values.reason }));
