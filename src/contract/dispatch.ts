// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Dispatch: sample slips, recording how the sample was sent, and correcting the
 * courier details afterwards.
 */
import { z } from 'zod';
import {
  bookingCodeSchema,
  dateSchema,
  dispatchModeSchema,
  hazardClassSchema,
  idSchema,
  sampleRefSchema,
  shortTextSchema,
  timestampSchema,
} from './common';

/** The booking's dispatch record. */
export const dispatchSchema = z.object({
  mode: dispatchModeSchema,
  /** `null` when sent in person. */
  courierName: z.string().nullable(),
  /** `null` when sent in person. */
  awbNo: z.string().nullable(),
  dispatchedAt: timestampSchema,
  /** For a courier the ETA at the lab; in person, the day of the drop. */
  expectedArrival: dateSchema,
  confirmedCount: z.int().min(1),
});
export type Dispatch = z.infer<typeof dispatchSchema>;

/**
 * `GET /bookings/:id/slips` response: everything printed on the sample slips,
 * one slip per sample. Available from `PAID` onwards.
 */
export const sampleSlipsSchema = z.object({
  bookingId: idSchema,
  bookingCode: bookingCodeSchema,
  itemName: z.string(),
  grade: z.string().nullable(),
  batchNo: z.string(),
  hazardClass: hazardClassSchema,
  /** The `parameter` of each booked test. */
  tests: z.array(z.string()),
  deliverTo: z.object({
    labName: z.string(),
    address: z.string(),
    receivingHours: z.string(),
  }),
  slips: z.array(
    z.object({
      sampleId: idSchema,
      /** 1-based position, as in "2 of 3". */
      seq: z.int().min(1),
      sampleRef: sampleRefSchema,
    }),
  ),
});
export type SampleSlips = z.infer<typeof sampleSlipsSchema>;

/**
 * `POST /bookings/:id/dispatch`: the buyer records the dispatch of a `PAID` booking.
 * `confirmedCount` and `confirmedBatchNo` are typed again by the buyer and must
 * equal the booking's sample count and batch (batch compared trimmed and
 * case-insensitively); otherwise the answer is `COUNT_MISMATCH` or
 * `BATCH_MISMATCH` and nothing is recorded (the buyer cancels and rebooks).
 * `mode` may differ from the mode chosen at booking time. A courier needs
 * `courierName` and `awbNo`; in person they are ignored.
 */
export const recordDispatchBodySchema = z
  .object({
    confirmedCount: z.int().min(1).max(20),
    confirmedBatchNo: shortTextSchema,
    mode: dispatchModeSchema,
    courierName: shortTextSchema.optional(),
    awbNo: shortTextSchema.optional(),
    expectedArrival: dateSchema,
  })
  .superRefine((v, ctx) => {
    if (v.mode !== 'courier') return;
    if (!v.courierName) ctx.addIssue({ code: 'custom', path: ['courierName'], message: 'Needed for a courier' });
    if (!v.awbNo) ctx.addIssue({ code: 'custom', path: ['awbNo'], message: 'Needed for a courier' });
  });
export type RecordDispatchBody = z.infer<typeof recordDispatchBodySchema>;

/**
 * `PATCH /bookings/:id/dispatch`: the only three fields that can change after
 * dispatch, while the booking is `SHIPPED` or `AWAITING_DROP`. Changing
 * `expectedArrival` clears the `not_arrived` flag's clock.
 */
export const updateDispatchBodySchema = z
  .object({
    courierName: shortTextSchema,
    awbNo: shortTextSchema,
    expectedArrival: dateSchema,
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), { message: 'Send at least one field' });
export type UpdateDispatchBody = z.infer<typeof updateDispatchBodySchema>;
