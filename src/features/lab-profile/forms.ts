import type { FieldErrors, Resolver, ResolverResult } from 'react-hook-form';
import {
  SLOT_LABELS,
  createLabTestBodySchema,
  updateLabTestBodySchema,
  setLabBankAccountBodySchema,
  setLabHolidaysBodySchema,
  setLabSlotsBodySchema,
  updateLabProfileBodySchema,
  type LabProfile,
  type LabSlot,
  type LabTest,
  type SetLabHolidaysBody,
  type SetLabSlotsBody,
  type SlotLabel,
} from '@/contract';
import { checkBody, contractResolver, numberOrUndefined, paiseToRupees, rupeesToPaise, textOrNull } from '@/lib/forms';

/* ---------- lab details ---------- */

export interface LabDetailsFormValues {
  address: string;
  city: string;
  pincode: string;
  /** Text of the coordinate inputs; empty clears the coordinate. */
  lat: string;
  lng: string;
  receivingHours: string;
}

export const LAB_DETAILS_FIELDS = ['address', 'city', 'pincode', 'lat', 'lng', 'receivingHours'] as const;

export function labDetailsDefaults(profile: LabProfile): LabDetailsFormValues {
  return {
    address: profile.address,
    city: profile.city,
    pincode: profile.pincode,
    lat: profile.lat === null ? '' : String(profile.lat),
    lng: profile.lng === null ? '' : String(profile.lng),
    receivingHours: profile.receivingHours,
  };
}

export function toLabDetailsBody(values: LabDetailsFormValues) {
  return {
    address: values.address,
    city: values.city,
    pincode: values.pincode.trim(),
    lat: numberOrUndefined(values.lat) ?? null,
    lng: numberOrUndefined(values.lng) ?? null,
    receivingHours: values.receivingHours,
  };
}

export const labDetailsResolver = contractResolver(updateLabProfileBodySchema, toLabDetailsBody);

/* ---------- tests ---------- */

/** What the inputs of the add/edit test dialog hold. Names match the request body. */
export interface LabTestFormValues {
  /** The chosen NABL 120 product's id as text; empty until one is picked. */
  nablProductId: string;
  /** The lab's own name for the test. */
  parameter: string;
  method: string;
  range: string;
  /** Rupees per sample as typed. Empty means "price on request". */
  pricePaise: string;
  tatDays: string;
  minQty: string;
  sampleConditions: string;
  isActive: boolean;
  /** `'true'` or `'false'`; empty until the lab chooses. */
  isAccredited: '' | 'true' | 'false';
  accreditationDeclared: boolean;
}

export const LAB_TEST_FIELDS = [
  'nablProductId',
  'parameter',
  'method',
  'range',
  'pricePaise',
  'tatDays',
  'minQty',
  'sampleConditions',
  'isActive',
  'isAccredited',
  'accreditationDeclared',
] as const;

export function labTestDefaults(test?: LabTest): LabTestFormValues {
  return {
    nablProductId: test?.nablProduct ? String(test.nablProduct.id) : '',
    parameter: test?.parameter ?? '',
    method: test?.method ?? '',
    range: test?.range ?? '',
    pricePaise: paiseToRupees(test?.pricePaise),
    tatDays: test ? String(test.tatDays) : '',
    minQty: test?.minQty ?? '',
    sampleConditions: test?.sampleConditions ?? '',
    isActive: test?.isActive ?? true,
    isAccredited: test ? (test.isAccredited ? 'true' : 'false') : '',
    // A new test, or a change of status, needs the lab to tick the declaration again.
    accreditationDeclared: false,
  };
}

const accredited = (value: LabTestFormValues['isAccredited']) => (value === '' ? undefined : value === 'true');

/** The body of `POST /lab/tests`. An empty price becomes `null`: the test is offered as "price on request". */
export function toLabTestBody(values: LabTestFormValues) {
  return {
    nablProductId: numberOrUndefined(values.nablProductId),
    parameter: values.parameter,
    method: values.method,
    range: textOrNull(values.range),
    pricePaise: rupeesToPaise(values.pricePaise),
    tatDays: numberOrUndefined(values.tatDays),
    minQty: textOrNull(values.minQty),
    sampleConditions: textOrNull(values.sampleConditions),
    isActive: values.isActive,
    isAccredited: accredited(values.isAccredited),
    accreditationDeclared: values.accreditationDeclared || undefined,
  };
}

/**
 * The body of `PATCH /lab/tests/:id` for `test`: every field, except that the product is left out
 * while none is picked (an older, unclassified test), and the accreditation status (with the
 * declaration) only when it changes.
 */
export function toLabTestUpdateBody(test: LabTest, values: LabTestFormValues) {
  const { nablProductId, isAccredited, accreditationDeclared, ...rest } = toLabTestBody(values);
  return {
    ...rest,
    ...(nablProductId === undefined ? {} : { nablProductId }),
    ...(isAccredited === undefined || isAccredited === test.isAccredited ? {} : { isAccredited, accreditationDeclared }),
  };
}

export const labTestResolver = contractResolver(createLabTestBodySchema, toLabTestBody);

export const labTestUpdateResolver = (test: LabTest) =>
  contractResolver(updateLabTestBodySchema, (values: LabTestFormValues) => toLabTestUpdateBody(test, values));

/* ---------- bank account ---------- */

export interface BankAccountFormValues {
  holderName: string;
  accountNo: string;
  ifsc: string;
}

export const BANK_ACCOUNT_FIELDS = ['holderName', 'accountNo', 'ifsc'] as const;

export const bankAccountResolver = contractResolver(setLabBankAccountBodySchema, (values: BankAccountFormValues) => ({
  holderName: values.holderName,
  accountNo: values.accountNo.replace(/\s/g, ''),
  ifsc: values.ifsc,
}));

/* ---------- weekly slots ---------- */

/** Monday first, as a working week reads. Values are the contract's weekday numbers (0 is Sunday). */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
export const WEEKDAY_NAME = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const SLOT_LABEL_NAME: Record<SlotLabel, string> = { morning: 'Morning', afternoon: 'Afternoon' };

const SLOT_DEFAULT_TIMES: Record<SlotLabel, { startTime: string; endTime: string }> = {
  morning: { startTime: '09:30', endTime: '13:00' },
  afternoon: { startTime: '14:00', endTime: '18:00' },
};

/** One cell of the weekly grid: a weekday and a label, open or not. */
export interface SlotCellValues {
  weekday: number;
  label: SlotLabel;
  open: boolean;
  startTime: string;
  endTime: string;
  capacity: string;
}

export interface SlotsFormValues {
  /** Always 14 cells, in `WEEKDAY_ORDER` then `SLOT_LABELS` order. */
  cells: SlotCellValues[];
}

/** The fixed grid of 14 cells, filled from the lab's saved slots. A cell without a saved slot is closed. */
export function slotsDefaults(slots: readonly LabSlot[]): SlotsFormValues {
  const cells: SlotCellValues[] = [];
  for (const weekday of WEEKDAY_ORDER) {
    for (const label of SLOT_LABELS) {
      const saved = slots.find((slot) => slot.weekday === weekday && slot.label === label);
      cells.push({
        weekday,
        label,
        open: Boolean(saved),
        startTime: saved?.startTime ?? SLOT_DEFAULT_TIMES[label].startTime,
        endTime: saved?.endTime ?? SLOT_DEFAULT_TIMES[label].endTime,
        capacity: saved ? String(saved.capacity) : '4',
      });
    }
  }
  return { cells };
}

/** The `PUT /lab/slots` body: only the open cells. `cellIndexes[i]` is the grid cell behind `slots[i]`. */
export function toSlotsBody(values: SlotsFormValues) {
  const cellIndexes: number[] = [];
  const slots = values.cells.flatMap((cell, index) => {
    if (!cell.open) return [];
    cellIndexes.push(index);
    return [
      {
        weekday: cell.weekday,
        label: cell.label,
        startTime: cell.startTime,
        endTime: cell.endTime,
        capacity: numberOrUndefined(cell.capacity),
      },
    ];
  });
  return { body: { slots }, cellIndexes };
}

/**
 * Validates the open cells with the contract schema. A message for `slots.2.endTime` is moved to the
 * grid cell that produced the third slot, so it shows under the right input.
 */
export const slotsResolver: Resolver<SlotsFormValues, unknown, SetLabSlotsBody> = (values) => {
  const { body, cellIndexes } = toSlotsBody(values);
  const result = checkBody(setLabSlotsBodySchema, body);
  if (result.ok) return { values: result.body, errors: {} };
  const cells: Record<string, Record<string, { type: string; message: string }>>[] = [];
  let root: { type: string; message: string } | undefined;
  for (const issue of result.issues) {
    const match = /^slots\.(\d+)\.(\w+)$/.exec(issue.path);
    const cellIndex = match ? cellIndexes[Number(match[1])] : undefined;
    if (match && cellIndex !== undefined) {
      const cell = (cells[cellIndex] ??= {});
      cell[match[2] as string] ??= { type: 'validate', message: issue.message } as never;
    } else {
      root ??= { type: 'validate', message: issue.message };
    }
  }
  const errors = { ...(cells.length ? { cells } : {}), ...(root ? { root } : {}) } as unknown as FieldErrors<SlotsFormValues>;
  return { values: {}, errors };
};

/* ---------- holidays ---------- */

export interface HolidayFormValues {
  date: string;
}

/**
 * Validates "the saved dates plus this one" with the contract schema; any problem (not a date, already
 * in the list, too many) is shown under the one date input. On success the body is the whole new list, sorted.
 */
export function holidayResolver(existing: readonly string[]): Resolver<HolidayFormValues, unknown, SetLabHolidaysBody> {
  const fail = (message: string): ResolverResult<HolidayFormValues, SetLabHolidaysBody> => ({
    values: {},
    errors: { date: { type: 'validate', message } },
  });
  return (values) => {
    if (existing.includes(values.date)) return fail('That date is already in the list');
    const result = checkBody(setLabHolidaysBodySchema, { dates: [...existing, values.date].sort() });
    return result.ok ? { values: result.body, errors: {} } : fail(result.issues[0]?.message ?? 'Enter a date');
  };
}
