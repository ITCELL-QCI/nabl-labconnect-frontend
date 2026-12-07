// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * The lab's own profile: details, request form template, tests and prices,
 * slots, holidays and bank account. Every endpoint is scoped to the caller's lab site.
 */
import { z } from 'zod';
import {
  accreditationStatusSchema,
  dateSchema,
  fileRefSchema,
  idSchema,
  ifscSchema,
  latSchema,
  lngSchema,
  pageQuerySchema,
  paginated,
  paiseSchema,
  pincodeSchema,
  queryBooleanSchema,
  shortTextSchema,
  slotLabelSchema,
  timeOfDaySchema,
  timestampSchema,
} from './common';
import { BOOKABILITY_ISSUES } from './enums';
import { requestFormFieldsSchema, requestFormModeSchema } from './request-form';

export const bookabilityIssueSchema = z.enum(BOOKABILITY_ISSUES);

/* ---------- profile ---------- */

/** `GET /lab/profile` response; also returned by `PATCH /lab/profile`, `PUT /lab/request-form` and `PUT /lab/request-form/settings`. */
export const labProfileSchema = z.object({
  id: idSchema,
  name: z.string(),
  nablCertNo: z.string(),
  validFrom: dateSchema,
  validTo: dateSchema,
  accreditationStatus: accreditationStatusSchema,
  address: z.string(),
  city: z.string(),
  pincode: z.string(),
  lat: z.number().nullable(),
  lng: z.number().nullable(),
  /** Free text shown to buyers and printed on sample slips, e.g. "Mon to Sat, 9:30 am to 6 pm". */
  receivingHours: z.string(),
  acceptingBookings: z.boolean(),
  /** The lab's test request PDF that buyers download, fill and upload. One per lab. */
  requestForm: fileRefSchema.nullable(),
  /** What buyers fill in with a booking: the PDF, the online form, or either one. */
  requestFormMode: requestFormModeSchema,
  /** The online form's questions. The default set until the lab saves its own. */
  requestFormFields: requestFormFieldsSchema,
  /** True while the lab uses the default questions. */
  requestFormIsDefault: z.boolean(),
  ratingAvg: z.number().nullable(),
  ratingCount: z.int().min(0),
  /** True when `bookabilityIssues` is empty: the lab appears as bookable in search. */
  bookable: z.boolean(),
  bookabilityIssues: z.array(bookabilityIssueSchema),
  updatedAt: timestampSchema,
});
export type LabProfile = z.infer<typeof labProfileSchema>;

/**
 * `PATCH /lab/profile`. The lab edits its address, coordinates, hours and the
 * accept-bookings switch. Name and accreditation fields are changed by the admin only.
 */
export const updateLabProfileBodySchema = z
  .object({
    address: z.string().trim().min(1).max(500),
    city: shortTextSchema,
    pincode: pincodeSchema,
    lat: latSchema.nullable(),
    lng: lngSchema.nullable(),
    receivingHours: shortTextSchema,
    acceptingBookings: z.boolean(),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Send at least one field' });
export type UpdateLabProfileBody = z.infer<typeof updateLabProfileBodySchema>;

/** `PUT /lab/request-form`. `fileId` is an upload of kind `request_form_template`; `null` removes the template. */
export const setRequestFormBodySchema = z.object({
  fileId: idSchema.nullable(),
});
export type SetRequestFormBody = z.infer<typeof setRequestFormBodySchema>;

/**
 * `PUT /lab/request-form/settings`: what buyers see and the online form's questions.
 * `fields: null` goes back to the default questions. With `form` or `both` the
 * form needs at least one question.
 */
export const setRequestFormSettingsBodySchema = z
  .object({
    mode: requestFormModeSchema,
    fields: requestFormFieldsSchema.nullable(),
  })
  .refine((v) => v.mode === 'pdf' || v.fields === null || v.fields.length > 0, {
    message: 'Add at least one question',
    path: ['fields'],
  });
export type SetRequestFormSettingsBody = z.infer<typeof setRequestFormSettingsBodySchema>;

/* ---------- tests (scope lines) ---------- */

/** One test the lab offers. Plain text; there is no taxonomy. */
export const labTestSchema = z.object({
  id: idSchema,
  discipline: z.string(),
  product: z.string(),
  parameter: z.string(),
  method: z.string(),
  range: z.string().nullable(),
  /** Price per sample before GST. `null` means "price on request". */
  pricePaise: paiseSchema.nullable(),
  tatDays: z.int().min(1),
  /** Minimum quantity per sample, as text, e.g. "3 pieces × 600 mm". */
  minQty: z.string().nullable(),
  sampleConditions: z.string().nullable(),
  isActive: z.boolean(),
});
export type LabTest = z.infer<typeof labTestSchema>;

/** `GET /lab/tests` query. */
export const listLabTestsQuerySchema = pageQuerySchema.extend({
  isActive: queryBooleanSchema.optional(),
});
export type ListLabTestsQuery = z.infer<typeof listLabTestsQuerySchema>;

export const labTestListSchema = paginated(labTestSchema);
export type LabTestList = z.infer<typeof labTestListSchema>;

/** `POST /lab/tests`. */
export const createLabTestBodySchema = z.object({
  discipline: shortTextSchema,
  product: shortTextSchema,
  parameter: shortTextSchema,
  method: shortTextSchema,
  range: shortTextSchema.nullable().default(null),
  pricePaise: paiseSchema.nullable(),
  tatDays: z.int().min(1).max(365),
  minQty: shortTextSchema.nullable().default(null),
  sampleConditions: z.string().trim().min(1).max(500).nullable().default(null),
  isActive: z.boolean().default(true),
});
export type CreateLabTestBody = z.infer<typeof createLabTestBodySchema>;

/** `PATCH /lab/tests/:id`. Existing bookings keep the price they copied. */
export const updateLabTestBodySchema = z
  .object({
    discipline: shortTextSchema,
    product: shortTextSchema,
    parameter: shortTextSchema,
    method: shortTextSchema,
    range: shortTextSchema.nullable(),
    pricePaise: paiseSchema.nullable(),
    tatDays: z.int().min(1).max(365),
    minQty: shortTextSchema.nullable(),
    sampleConditions: z.string().trim().min(1).max(500).nullable(),
    isActive: z.boolean(),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Send at least one field' });
export type UpdateLabTestBody = z.infer<typeof updateLabTestBodySchema>;

/* ---------- slots ---------- */

/** Weekday number: 0 is Sunday, 6 is Saturday (as JavaScript's `Date#getDay`). */
export const weekdaySchema = z.int().min(0).max(6);

export const labSlotInputSchema = z
  .object({
    weekday: weekdaySchema,
    label: slotLabelSchema,
    startTime: timeOfDaySchema,
    endTime: timeOfDaySchema,
    /** Bookings the lab takes in this slot on one day. 0 closes the slot. */
    capacity: z.int().min(0).max(1000),
  })
  .refine((v) => v.startTime < v.endTime, { message: 'endTime must be after startTime', path: ['endTime'] });
export type LabSlotInput = z.infer<typeof labSlotInputSchema>;

export const labSlotSchema = z.object({
  id: idSchema,
  weekday: weekdaySchema,
  label: slotLabelSchema,
  startTime: timeOfDaySchema,
  endTime: timeOfDaySchema,
  capacity: z.int().min(0),
});
export type LabSlot = z.infer<typeof labSlotSchema>;

/**
 * `GET /lab/slots` and `PUT /lab/slots` response. The whole weekly pattern, not a
 * page: a lab has at most 14 slots (two labels on seven weekdays).
 */
export const labSlotsSchema = z.object({
  slots: z.array(labSlotSchema),
});
export type LabSlots = z.infer<typeof labSlotsSchema>;

/**
 * `PUT /lab/slots`: replaces the weekly pattern. One entry per (weekday, label)
 * at most. A (weekday, label) that is left out is removed; existing bookings in
 * it are not affected.
 */
export const setLabSlotsBodySchema = z.object({
  slots: z
    .array(labSlotInputSchema)
    .max(14)
    .refine((slots) => new Set(slots.map((s) => `${s.weekday}:${s.label}`)).size === slots.length, {
      message: 'Only one slot per weekday and label',
    }),
});
export type SetLabSlotsBody = z.infer<typeof setLabSlotsBodySchema>;

/* ---------- holidays ---------- */

/** `GET /lab/holidays` and `PUT /lab/holidays` response: every date the lab is closed, ascending. */
export const labHolidaysSchema = z.object({
  dates: z.array(dateSchema),
});
export type LabHolidays = z.infer<typeof labHolidaysSchema>;

/** `PUT /lab/holidays`: replaces the whole list. */
export const setLabHolidaysBodySchema = z.object({
  dates: z
    .array(dateSchema)
    .max(366)
    .refine((dates) => new Set(dates).size === dates.length, { message: 'Dates must be unique' }),
});
export type SetLabHolidaysBody = z.infer<typeof setLabHolidaysBodySchema>;

/* ---------- bank account ---------- */

export const labBankAccountSchema = z.object({
  id: idSchema,
  holderName: z.string(),
  /** Only the last four digits are ever returned, e.g. `XXXXXXXX4321`. */
  accountNoMasked: z.string(),
  ifsc: z.string(),
  /** Payouts need `true`. Set by the admin (`POST /admin/labs/:id/bank-account/verify`), never by the lab. */
  verified: z.boolean(),
  updatedAt: timestampSchema,
});
export type LabBankAccount = z.infer<typeof labBankAccountSchema>;

/** `GET /lab/bank-account` and `PUT /lab/bank-account` response. `null` until the lab adds one. */
export const labBankAccountResponseSchema = z.object({
  bankAccount: labBankAccountSchema.nullable(),
});
export type LabBankAccountResponse = z.infer<typeof labBankAccountResponseSchema>;

/**
 * `PUT /lab/bank-account`: sets or replaces the lab's one account. Replacing it
 * with different details clears `verified` until the admin verifies it again.
 */
export const setLabBankAccountBodySchema = z.object({
  holderName: shortTextSchema,
  accountNo: z.string().trim().regex(/^[0-9]{9,18}$/, 'Expected 9 to 18 digits'),
  ifsc: ifscSchema,
});
export type SetLabBankAccountBody = z.infer<typeof setLabBankAccountBodySchema>;
