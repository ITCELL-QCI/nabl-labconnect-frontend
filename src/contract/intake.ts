// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Intake: finding a booking from the code on a slip, checking the sample in,
 * and the buyer's answer when the lab found a deviation.
 */
import { z } from 'zod';
import {
  bookingCodeSchema,
  fileRefSchema,
  idSchema,
  intakeCheckSchema,
  intakeOutcomeSchema,
  longTextSchema,
  sampleRefSchema,
  shortTextSchema,
  timestampSchema,
} from './common';
import { INTAKE_CHECKS } from './enums';
import { fileIdsSchema } from './files';

/** All five checks, each `true` when it passed. */
export const intakeChecklistSchema = z.record(intakeCheckSchema, z.boolean());
export type IntakeChecklist = z.infer<typeof intakeChecklistSchema>;

/** The booking's intake record. */
export const intakeSchema = z.object({
  outcome: intakeOutcomeSchema,
  checklist: intakeChecklistSchema,
  receivedCount: z.int().min(0),
  note: z.string().nullable(),
  checkedByName: z.string(),
  checkedAt: timestampSchema,
  /** `null` until the buyer answers a deviation; stays `null` for other outcomes. */
  buyerConsent: z.boolean().nullable(),
  consentAt: timestampSchema.nullable(),
  photos: z.array(fileRefSchema),
});
export type Intake = z.infer<typeof intakeSchema>;

/**
 * `GET /lab/intake/find?code=` query. `code` is what the receiver reads off the
 * slip: a booking code (`LS-24811`) or a sample reference (`LS-24811-S2`).
 * Only the caller's own lab's bookings are found; anything else is `NOT_FOUND`.
 * The response is the booking detail.
 */
export const findIntakeQuerySchema = z.object({
  code: z.string().trim().toUpperCase().pipe(z.union([bookingCodeSchema, sampleRefSchema])),
});
export type FindIntakeQuery = z.infer<typeof findIntakeQuerySchema>;

/**
 * `POST /bookings/:id/intake`: the lab checks in a `SHIPPED` or `AWAITING_DROP`
 * booking. `outcome` picks the transition:
 * - `accepted`: every check passed and the count is right; booking goes to `IN_TESTING`
 * - `deviation`: something is off but testing may be possible; goes to
 *   `DEVIATION_PENDING` until the buyer consents or declines
 * - `rejected`: the sample cannot be tested; goes to `INTAKE_REJECTED` with a refund
 *
 * `confirmedCode` and `confirmedBatchNo` are read off the slip and typed by the
 * receiver; a difference from the booking is `BOOKING_CODE_MISMATCH` or
 * `BATCH_MISMATCH` (wrong booking opened) and nothing is recorded.
 * `accepted` with a failed check or with `receivedCount` different from the
 * booking's sample count is refused (`VALIDATION_FAILED` / `COUNT_MISMATCH`):
 * record it as a deviation or a rejection instead. Those two need a note.
 *
 * `labSampleIds` are the lab's own identifiers. For any sample left out the
 * platform makes one. Ignored when the outcome is `rejected`.
 */
export const recordIntakeBodySchema = z
  .object({
    confirmedCode: z.string().trim().toUpperCase().pipe(bookingCodeSchema),
    confirmedBatchNo: shortTextSchema,
    receivedCount: z.int().min(0).max(100),
    checklist: intakeChecklistSchema,
    outcome: intakeOutcomeSchema,
    note: longTextSchema.optional(),
    /** Uploads of kind `intake_photo`. */
    photoFileIds: fileIdsSchema.default([]),
    labSampleIds: z
      .array(z.object({ sampleId: idSchema, labSampleId: shortTextSchema }))
      .max(20)
      .default([]),
  })
  .superRefine((v, ctx) => {
    if (v.outcome === 'accepted') {
      for (const check of INTAKE_CHECKS) {
        if (!v.checklist[check]) {
          ctx.addIssue({
            code: 'custom',
            path: ['checklist', check],
            message: 'A failed check cannot be accepted: record a deviation or reject the sample',
          });
        }
      }
    } else if (!v.note) {
      ctx.addIssue({ code: 'custom', path: ['note'], message: 'Say what is wrong' });
    }
    const ids = v.labSampleIds.map((s) => s.sampleId);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({ code: 'custom', path: ['labSampleIds'], message: 'Each sample once' });
    }
  });
export type RecordIntakeBody = z.infer<typeof recordIntakeBodySchema>;
