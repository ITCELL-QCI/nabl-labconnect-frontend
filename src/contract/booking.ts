// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Bookings: holding a slot, making a request, the lab's decision, the counter,
 * withdrawing and cancelling, plus the two read shapes every booking screen
 * uses: the list row and the booking detail.
 *
 * Every endpoint that acts on one booking (`POST /bookings/:id/...`, including
 * the dispatch, intake, report, dispute and rating endpoints in the other files)
 * answers with the full, updated `bookingDetailSchema`, so the page can re-render
 * without a second request.
 *
 * `:id` in booking paths is the booking's UUID. The human code (`LS-24811`) is
 * the `code` field.
 */
import { z } from 'zod';
import { BOOKING_ACTIONS, BOOKING_EVENT_TYPES, PROGRESS_STEPS, TRANSITION_ACTORS } from './booking-transitions';
import {
  bookingCodeSchema,
  bookingFlagSchema,
  bookingRefSchema,
  bookingStatusSchema,
  cancelledBySchema,
  counterStatusSchema,
  csvEnumSchema,
  dateSchema,
  dispatchModeSchema,
  fileRefSchema,
  hazardClassSchema,
  idSchema,
  longTextSchema,
  pageQuerySchema,
  paginated,
  paiseSchema,
  queryBooleanSchema,
  refundStatusSchema,
  rejectReasonSchema,
  sampleRefSchema,
  shortTextSchema,
  signedPaiseSchema,
  slotLabelSchema,
  timeOfDaySchema,
  timestampSchema,
} from './common';
import { requestFormAnswersSchema, requestFormResponseSchema } from './request-form';
import { dispatchSchema } from './dispatch';
import { disputeSchema, ratingSchema } from './dispute';
import { BOOKING_STATUSES, type BookingStatus, type Role } from './enums';
import { fileIdsSchema } from './files';
import { intakeSchema } from './intake';
import { paymentSummarySchema, priceBreakdownSchema, refundSummarySchema } from './payment';
import { reportSchema } from './report';

export const bookingActionSchema = z.enum(BOOKING_ACTIONS);
export const bookingEventTypeSchema = z.enum(BOOKING_EVENT_TYPES);
export const transitionActorSchema = z.enum(TRANSITION_ACTORS);

/** Most samples one booking may have (the prototype's form limit). */
export const MAX_SAMPLES_PER_BOOKING = 20;
/** Most tests one booking may have. */
export const MAX_LINES_PER_BOOKING = 30;

/** The request form the buyer sent for one material: the filled PDF or the answers to the online form. */
export const bookingRequestFormSchema = z.object({
  material: z.string(),
  /** The buyer's filled copy of the lab's PDF. */
  file: fileRefSchema.nullable(),
  /** The answers to the online form, with the questions as they were when booked. */
  responses: z.array(requestFormResponseSchema).nullable(),
});
export type BookingRequestForm = z.infer<typeof bookingRequestFormSchema>;

/* ---------- slot hold ---------- */

/**
 * `POST /bookings/slot-hold`: the buyer reserves one place in a slot while
 * filling in the booking form. The hold lasts `slot_hold_minutes` (default 15)
 * and is released by itself. A full slot or a holiday is `SLOT_UNAVAILABLE`.
 * A buyer holds one slot per lab at a time: a new hold replaces the old one.
 */
export const createSlotHoldBodySchema = z.object({
  labSiteId: idSchema,
  slotId: idSchema,
  date: dateSchema,
});
export type CreateSlotHoldBody = z.infer<typeof createSlotHoldBodySchema>;

export const slotHoldSchema = z.object({
  /** Opaque. Send it back as `slotHoldId` in `POST /bookings`. */
  holdId: z.string(),
  labSiteId: idSchema,
  slotId: idSchema,
  date: dateSchema,
  expiresAt: timestampSchema,
});
export type SlotHold = z.infer<typeof slotHoldSchema>;

/* ---------- create ---------- */

/**
 * `POST /bookings`: the buyer submits a request. One lab, one item, one batch,
 * N identical samples, one or more tests; every test runs on every sample.
 *
 * - `scopeLineIds`: tests of that lab. A test of another lab or an inactive one
 *   is `TEST_NOT_AVAILABLE`. "Price on request" tests are allowed and count as 0
 *   until the lab sets the price with its counter.
 * - `buyerSiteId`: the site the sample comes from; the default site when left out.
 * - `requestedDate` + `slotId`: when the sample is expected at the lab. The date
 *   must be tomorrow or later.
 * - `slotHoldId`: the hold made while filling the form. Without it the slot is
 *   taken directly if it still has room (`SLOT_UNAVAILABLE` otherwise); an
 *   unknown or lapsed hold is `SLOT_HOLD_EXPIRED`.
 * - `requestForms`: the lab's request form for each material of the chosen tests
 *   (`LabDetail.materialForms`): `fileId`, the PDF filled in (kind
 *   `test_request_form`), or `answers` to the online form by question id. For a
 *   material whose form the lab offers, exactly one of the two is required.
 * - `documentFileIds`: optional extra documents (kind `booking_doc`).
 *
 * A lab that is not bookable is `LAB_NOT_BOOKABLE`. Prices and fee rates are
 * copied onto the booking here and do not follow later changes.
 */
export const createBookingBodySchema = z.object({
  labSiteId: idSchema,
  buyerSiteId: idSchema.optional(),
  scopeLineIds: z
    .array(idSchema)
    .min(1)
    .max(MAX_LINES_PER_BOOKING)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Each test once' }),
  itemName: shortTextSchema,
  grade: shortTextSchema.optional(),
  batchNo: shortTextSchema,
  sampleCount: z.int().min(1).max(MAX_SAMPLES_PER_BOOKING),
  qtyPerSample: shortTextSchema.optional(),
  hazardClass: hazardClassSchema.default('none'),
  dispatchMode: dispatchModeSchema,
  requestedDate: dateSchema,
  slotId: idSchema,
  slotHoldId: z.string().min(1).max(200).optional(),
  notes: longTextSchema.optional(),
  requestForms: z
    .array(
      z.object({
        /** The material's name or key (`materialKey`). */
        material: shortTextSchema,
        fileId: idSchema.optional(),
        answers: requestFormAnswersSchema.optional(),
      }),
    )
    .max(MAX_LINES_PER_BOOKING)
    .default([]),
  documentFileIds: fileIdsSchema.default([]),
});
export type CreateBookingBody = z.infer<typeof createBookingBodySchema>;

/* ---------- actions ---------- */

/** `POST /bookings/:id/reject`: the lab rejects a `REQUESTED` booking. `other` needs a note. */
export const rejectBookingBodySchema = z
  .object({
    reason: rejectReasonSchema,
    note: longTextSchema.optional(),
  })
  .refine((v) => v.reason !== 'other' || !!v.note, { message: 'Say why', path: ['note'] });
export type RejectBookingBody = z.infer<typeof rejectBookingBodySchema>;

/**
 * `POST /bookings/:id/counter`: the lab's one counter on a `REQUESTED` booking.
 * It may change any of three things; at least one must differ from the request.
 * - `proposedDate`: a new arrival date (the slot label is kept)
 * - `priceAdjustmentPaise`: added to the tests amount of the whole booking;
 *   negative for a discount. It may not make the tests amount negative.
 * - `proposedQtyPerSample`: a new quantity per sample (not a new sample count)
 *
 * A second counter is `COUNTER_ALREADY_USED`. The buyer has
 * `counter_response_hours` (default 24) to answer.
 */
export const counterBookingBodySchema = z
  .object({
    proposedDate: dateSchema.optional(),
    priceAdjustmentPaise: signedPaiseSchema.default(0),
    proposedQtyPerSample: shortTextSchema.optional(),
    note: longTextSchema,
  })
  .refine(
    (v) => v.proposedDate !== undefined || v.priceAdjustmentPaise !== 0 || v.proposedQtyPerSample !== undefined,
    { message: 'Change the date, the price or the quantity' },
  );
export type CounterBookingBody = z.infer<typeof counterBookingBodySchema>;

/**
 * `POST /bookings/:id/cancel`: the buyer (from `ACCEPTED` or `PAID`) or the lab
 * (from `PAID`, `SHIPPED` or `AWAITING_DROP`) cancels. After payment this creates
 * a refund by the PLAN A5 table. The admin uses `POST /admin/bookings/:id/cancel`.
 */
export const cancelBookingBodySchema = z.object({
  reason: longTextSchema,
});
export type CancelBookingBody = z.infer<typeof cancelBookingBodySchema>;

/* ---------- shared pieces of the read shapes ---------- */

export const progressSchema = z.object({
  /** Index into `PROGRESS_STEPS` (0 to 6): the step the booking is at, or where it stopped. */
  step: z.int().min(0).max(PROGRESS_STEPS.length - 1),
  /** The booking left the flow at `step` (one of the five exit statuses). */
  exited: z.boolean(),
});
export type Progress = z.infer<typeof progressSchema>;

/** Every stored deadline of a booking. A deadline that does not apply (yet) is `null`. */
export const bookingDeadlinesSchema = z.object({
  /** The lab must answer the request by this time. */
  labRespondBy: timestampSchema.nullable(),
  /** The buyer must answer the counter by this time. */
  counterRespondBy: timestampSchema.nullable(),
  /** The buyer must pay by this time. */
  payBy: timestampSchema.nullable(),
  /** A dispute can be raised until this time. */
  disputeUntil: timestampSchema.nullable(),
  /** Check-in date plus the longest turnaround among the tests. Informational: nothing expires. */
  reportDueDate: dateSchema.nullable(),
});
export type BookingDeadlines = z.infer<typeof bookingDeadlinesSchema>;

export const bookingSlotSchema = z.object({
  id: idSchema,
  label: slotLabelSchema,
  startTime: timeOfDaySchema,
  endTime: timeOfDaySchema,
});
export type BookingSlot = z.infer<typeof bookingSlotSchema>;

/** A released report as listed on booking rows and the Reports page. */
export const reportBriefSchema = z.object({
  id: idSchema,
  ulr: z.string(),
  version: z.int().min(1),
  /** `null` when the report covers all samples. */
  sampleRef: sampleRefSchema.nullable(),
  releasedAt: timestampSchema,
});
export type ReportBrief = z.infer<typeof reportBriefSchema>;

/* ---------- list ---------- */

/**
 * Named filters matching the prototype's filter chips. What "needs action"
 * means depends on the caller's role: see `NEEDS_ACTION_STATUSES`.
 * - `all`: everything the caller may see
 * - `needs_action`: the caller has something to do
 * - `in_progress`: before `RELEASED`, not an exit, and not waiting on the caller
 * - `active`: not an exit and not `CLOSED`
 * - `completed`: `RELEASED`, `DISPUTED` or `CLOSED`
 * - `ended`: the five exits
 */
export const BOOKING_LIST_VIEWS = ['all', 'needs_action', 'in_progress', 'active', 'completed', 'ended'] as const;
export type BookingListView = (typeof BOOKING_LIST_VIEWS)[number];

/**
 * Statuses in which a booking waits on each role. For the admin a booking also
 * needs action when it has any flag or a pending refund, whatever its status.
 */
export const NEEDS_ACTION_STATUSES: Record<Role, readonly BookingStatus[]> = {
  buyer: ['COUNTERED', 'ACCEPTED', 'PAID', 'DEVIATION_PENDING'],
  lab: ['REQUESTED', 'SHIPPED', 'AWAITING_DROP', 'IN_TESTING'],
  admin: ['DISPUTED'],
};

/**
 * - `recent`: last changed first (default)
 * - `reply_deadline`: `labRespondBy` soonest first (the lab's request inbox)
 * - `arrival`: expected arrival soonest first (the lab's intake list)
 * - `report_due`: `reportDueDate` soonest first (the lab's testing list)
 */
export const BOOKING_LIST_SORTS = ['recent', 'reply_deadline', 'arrival', 'report_due'] as const;
export type BookingListSort = (typeof BOOKING_LIST_SORTS)[number];

/**
 * `GET /bookings` query. A buyer gets its organisation's bookings, a lab its
 * site's, the admin all of them (the admin's own list with more filters is
 * `GET /admin/bookings`). `view` and `status` combine with AND.
 */
export const listBookingsQuerySchema = pageQuerySchema.extend({
  view: z.enum(BOOKING_LIST_VIEWS).default('all'),
  /** One or more statuses, comma-separated: `status=PAID,SHIPPED,AWAITING_DROP`. */
  status: csvEnumSchema(BOOKING_STATUSES).optional(),
  /** Matches booking code, item, batch, lab name and buyer name. */
  q: z.string().trim().max(200).optional(),
  /** Only bookings with (or without) a released report: the Reports page uses `true`. */
  hasReport: queryBooleanSchema.optional(),
  sort: z.enum(BOOKING_LIST_SORTS).default('recent'),
});
export type ListBookingsQuery = z.infer<typeof listBookingsQuerySchema>;

/**
 * One row of a booking list. Carries what the prototype's rows, the lab's
 * request cards, intake cards and testing cards show.
 *
 * Role visibility: `labNetPaise` is sent to the lab and the admin only.
 */
export const bookingListItemSchema = z.object({
  id: idSchema,
  code: bookingCodeSchema,
  status: bookingStatusSchema,
  itemName: z.string(),
  grade: z.string().nullable(),
  batchNo: z.string(),
  sampleCount: z.int().min(1),
  hazardClass: hazardClassSchema,
  dispatchMode: dispatchModeSchema,
  /** When the sample is expected at the lab (the counter's date once accepted). */
  requestedDate: dateSchema,
  slotLabel: slotLabelSchema,
  /** One entry per booked test, in order. */
  lines: z.array(
    z.object({
      parameter: z.string(),
      method: z.string(),
      unitPricePaise: paiseSchema.nullable(),
      isAccredited: z.boolean(),
    }),
  ),
  lab: z.object({ id: idSchema, name: z.string() }),
  buyer: z.object({ orgId: idSchema, orgName: z.string() }),
  flags: z.array(bookingFlagSchema),
  /** The caller has something to do on this booking. */
  needsAction: z.boolean(),
  progress: progressSchema,
  deadlines: bookingDeadlinesSchema,
  /** The tests amount: sum of line prices × samples + adjustment. */
  testsPaise: paiseSchema,
  /** What the buyer pays. */
  totalPaise: paiseSchema,
  /** Lab and admin only. */
  labNetPaise: paiseSchema.optional(),
  /** `null` until dispatch is recorded. */
  dispatch: z
    .object({
      mode: dispatchModeSchema,
      courierName: z.string().nullable(),
      awbNo: z.string().nullable(),
      expectedArrival: dateSchema,
    })
    .nullable(),
  /** The lab's sample ids, set at intake; empty before. */
  labSampleIds: z.array(z.string()),
  /** Current released reports; empty before release. */
  reports: z.array(reportBriefSchema),
  /** `null` when no refund was created. */
  refund: z.object({ amountPaise: paiseSchema, status: refundStatusSchema }).nullable(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type BookingListItem = z.infer<typeof bookingListItemSchema>;

/**
 * `GET /bookings` response: the list envelope plus, for the filter chips, how
 * many of the caller's bookings fall in each view (ignoring the other filters).
 */
export const bookingListSchema = paginated(bookingListItemSchema).extend({
  viewCounts: z.record(z.enum(BOOKING_LIST_VIEWS), z.int().min(0)),
});
export type BookingList = z.infer<typeof bookingListSchema>;

/* ---------- detail ---------- */

export const bookingLineSchema = z.object({
  id: idSchema,
  /** The lab's test this line was copied from; `null` if the lab has since deleted it. */
  scopeLineId: idSchema.nullable(),
  parameter: z.string(),
  product: z.string(),
  method: z.string(),
  /** Price per sample copied at request time. `null` was "price on request" and counts as 0. */
  unitPricePaise: paiseSchema.nullable(),
  tatDays: z.int().min(1),
  /** Whether the lab declared the test accredited when it was booked. */
  isAccredited: z.boolean(),
});
export type BookingLine = z.infer<typeof bookingLineSchema>;

export const sampleSchema = z.object({
  id: idSchema,
  /** 1-based. */
  seq: z.int().min(1),
  sampleRef: sampleRefSchema,
  /** The lab's own id for the sample; `null` until intake. */
  labSampleId: z.string().nullable(),
});
export type Sample = z.infer<typeof sampleSchema>;

/** The lab's one counter. */
export const counterSchema = z.object({
  /** `null` when the lab did not change the date. */
  proposedDate: dateSchema.nullable(),
  priceAdjustmentPaise: signedPaiseSchema,
  /** `null` when the lab did not change the quantity. */
  proposedQtyPerSample: z.string().nullable(),
  note: z.string(),
  status: counterStatusSchema,
  respondBy: timestampSchema,
  createdAt: timestampSchema,
  /** The price breakdown the booking gets if the buyer accepts. Same role visibility as `price`. */
  proposedPrice: priceBreakdownSchema,
});
export type Counter = z.infer<typeof counterSchema>;

/** One entry of the booking's timeline (`booking_events`), oldest first in the detail. */
export const bookingEventSchema = z.object({
  id: idSchema,
  type: bookingEventTypeSchema,
  /** A sentence ready to show, e.g. "Sent by Blue Dart, AWB 81234567890". Written by the server. */
  text: z.string(),
  actorRole: transitionActorSchema,
  /** The person's name, or "Lab Connect" for the system. */
  actorName: z.string(),
  /** `null` for events that did not change the status. */
  fromStatus: bookingStatusSchema.nullable(),
  toStatus: bookingStatusSchema.nullable(),
  /** Set when the event is about one sample. */
  sampleId: idSchema.nullable(),
  createdAt: timestampSchema,
});
export type BookingEvent = z.infer<typeof bookingEventSchema>;

/** Where the lab's share of a paid booking stands. */
export const LAB_SHARE_STATUSES = ['pending', 'available', 'refunded'] as const;
export type LabShareStatus = (typeof LAB_SHARE_STATUSES)[number];

/**
 * `GET /bookings/:id` response, and the response of every booking action.
 * The same shape for all three roles; fields a role may not see are left out
 * (optional keys) or emptied, as noted on each field:
 *
 * - buyer never gets: `price.commission*`, `price.labNetPaise`,
 *   `price.platformRevenuePaise`, `labShareStatus`, draft reports
 * - lab never gets: `price.platformRevenuePaise`, `payment.gatewayRef`,
 *   `reports[].shareLinks`
 * - `buyer.email` and `buyer.phone` go to the lab and the admin only
 * - `allowedActions` is computed for the caller
 */
export const bookingDetailSchema = z.object({
  id: idSchema,
  code: bookingCodeSchema,
  status: bookingStatusSchema,

  itemName: z.string(),
  grade: z.string().nullable(),
  batchNo: z.string(),
  sampleCount: z.int().min(1),
  /** The counter's quantity once a counter that changed it is accepted. */
  qtyPerSample: z.string().nullable(),
  hazardClass: hazardClassSchema,
  /** Chosen at booking time; `dispatch.mode` is how it was actually sent. */
  dispatchMode: dispatchModeSchema,
  /** When the sample is expected at the lab (the counter's date once accepted). */
  requestedDate: dateSchema,
  slot: bookingSlotSchema,
  notes: z.string().nullable(),

  /** Set when the status is `REJECTED`. */
  rejectReason: rejectReasonSchema.nullable(),
  rejectNote: z.string().nullable(),
  /** Set when the status is `CANCELLED`. */
  cancelledBy: cancelledBySchema.nullable(),
  cancelReason: z.string().nullable(),

  flags: z.array(bookingFlagSchema),
  deadlines: bookingDeadlinesSchema,
  progress: progressSchema,

  lab: z.object({
    id: idSchema,
    name: z.string(),
    address: z.string(),
    city: z.string(),
    nablCertNo: z.string(),
    receivingHours: z.string(),
  }),
  buyer: z.object({
    orgId: idSchema,
    orgName: z.string(),
    contactName: z.string(),
    /** Lab and admin only. */
    email: z.string().optional(),
    /** Lab and admin only. */
    phone: z.string().nullable().optional(),
    site: z.object({
      id: idSchema,
      label: z.string(),
      address: z.string(),
      city: z.string(),
      pincode: z.string(),
    }),
  }),

  lines: z.array(bookingLineSchema).min(1),
  samples: z.array(sampleSchema).min(1),
  /** `null` when the lab never countered. */
  counter: counterSchema.nullable(),
  /** The request form sent for each material, in the order of the lines. Materials that needed none are left out. */
  requestForms: z.array(bookingRequestFormSchema),
  /** Extra documents the buyer attached. */
  documents: z.array(fileRefSchema),

  price: priceBreakdownSchema,
  /** The captured payment; `null` before `PAID`. */
  payment: paymentSummarySchema.nullable(),
  refund: refundSummarySchema.nullable(),
  /** Lab and admin only; `null` before payment. */
  labShareStatus: z.enum(LAB_SHARE_STATUSES).nullable().optional(),

  dispatch: dispatchSchema.nullable(),
  intake: intakeSchema.nullable(),

  /**
   * Every version of every report, newest version first. The buyer gets no
   * drafts, so for the buyer this is empty until the booking is released.
   */
  reports: z.array(reportSchema),
  /** Samples no current report covers yet. Empty means the lab may release. Lab and admin only. */
  uncoveredSampleIds: z.array(idSchema).optional(),

  dispute: disputeSchema.nullable(),
  rating: ratingSchema.nullable(),

  /** The timeline, oldest first. */
  events: z.array(bookingEventSchema),
  /** What the caller may do now. Drive every button from this list. */
  allowedActions: z.array(bookingActionSchema),

  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type BookingDetail = z.infer<typeof bookingDetailSchema>;

/**
 * `POST /bookings` response: the new booking's detail plus the duplicate-batch
 * warning of the prototype's booking form.
 *
 * `duplicateBatch` is another booking of the same buyer organisation with the
 * same lab and the same batch number (compared trimmed and case-insensitively)
 * that is still active (not an exit and not `CLOSED`); the most recent one when
 * there are several, `null` when there is none. It is only a warning: the new
 * booking has been created either way.
 */
export const bookingCreatedSchema = bookingDetailSchema.extend({
  duplicateBatch: bookingRefSchema.nullable(),
});
export type BookingCreated = z.infer<typeof bookingCreatedSchema>;
