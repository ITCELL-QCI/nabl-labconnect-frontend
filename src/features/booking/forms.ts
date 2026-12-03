import type { FieldError, FieldValues, Resolver } from 'react-hook-form';
import {
  cancelBookingBodySchema,
  counterBookingBodySchema,
  createBookingBodySchema,
  rejectBookingBodySchema,
  type CreateBookingBody,
  type DispatchMode,
  type HazardClass,
  type RejectReason,
} from '@/contract';
import { contractResolver, numberOrUndefined, textOrNull } from '@/lib/forms';

/* ---------- book a test ---------- */

/** What the inputs of the booking form hold. Names match the request body; the files are sent first. */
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
  /** The lab's request PDF, filled in. */
  requestForm: File | null;
  /** Optional extra documents. */
  documents: File[];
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

export function bookingDefaults(requestedDate: string): BookingFormValues {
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
    requestForm: null,
    documents: [],
  };
}

/** What the form cannot know from its inputs. */
export interface BookingFormContext {
  labSiteId: string;
  scopeLineIds: readonly string[];
  /** The lab has a request form template, so the filled copy must be attached. */
  requestFormRequired: boolean;
  /** Today in Asia/Kolkata, `YYYY-MM-DD`: the arrival date must be later. */
  today: string;
}

/** The typed part of `POST /bookings`; file ids and the slot hold are added by `toCreateBookingBody`. */
export function toBookingDraft(values: BookingFormValues, context: Pick<BookingFormContext, 'labSiteId' | 'scopeLineIds'>) {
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
  };
}

/**
 * The contract's rules for the typed fields, plus two the form can check early: the arrival date
 * is tomorrow or later, and the filled request form is attached when the lab has one.
 */
export function bookingResolver(context: BookingFormContext): Resolver<BookingFormValues, unknown, CreateBookingBody> {
  const inner = contractResolver(createBookingBodySchema, (values: BookingFormValues) => toBookingDraft(values, context));
  return async (values, ctx, options) => {
    const result = await inner(values, ctx, options);
    const extra: Record<string, FieldError> = {};
    if (values.requestedDate && values.requestedDate <= context.today && !('requestedDate' in result.errors)) {
      extra.requestedDate = { type: 'min', message: 'Pick an arrival date from tomorrow onwards.' };
    }
    if (context.requestFormRequired && !values.requestForm) {
      extra.requestForm = { type: 'required', message: 'Attach the lab’s request form, filled in' };
    }
    if (Object.keys(extra).length === 0) return result;
    return { values: {}, errors: { ...result.errors, ...extra } } as Awaited<ReturnType<typeof inner>>;
  };
}

/** The `POST /bookings` body once the files are uploaded and the slot is held. */
export function toCreateBookingBody(
  draft: CreateBookingBody,
  extras: { slotHoldId?: string | null; testRequestFormFileId?: string | null; documentFileIds?: readonly string[] },
): CreateBookingBody {
  return {
    ...draft,
    slotHoldId: extras.slotHoldId ?? undefined,
    testRequestFormFileId: extras.testRequestFormFileId ?? undefined,
    documentFileIds: [...(extras.documentFileIds ?? [])],
  };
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
