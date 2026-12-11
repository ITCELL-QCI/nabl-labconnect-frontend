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
  /** Overall: `accepted` when any sample was accepted, `deviation` while one waits for the buyer, `rejected` when all were. */
  checklist: intakeChecklistSchema,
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

/** The lab's finding for one sample at check-in. */
export const sampleIntakeInputSchema = z
  .object({
    sampleId: idSchema,
    outcome: intakeOutcomeSchema,
    checklist: intakeChecklistSchema,
    /** The lab's own identifier for the sample; the platform makes one when left out. Ignored when rejected. */
    labSampleId: shortTextSchema.optional(),
    note: longTextSchema.optional(),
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
  });
export type SampleIntakeInput = z.infer<typeof sampleIntakeInputSchema>;

/**
 * `POST /bookings/:id/intake`: the lab checks in a `SHIPPED` or `AWAITING_DROP` booking, with one
 * finding per accepted sample (every one of them, each once):
 * - `accepted`: every check passed; the sample is tested
 * - `deviation`: something is off but testing may be possible; the buyer consents or declines
 * - `rejected`: the sample cannot be tested; it is refunded in full
 *
 * The booking goes to `DEVIATION_PENDING` when any sample is a deviation, else to `IN_TESTING` when
 * any is accepted, else (all rejected) to `INTAKE_REJECTED`. Samples rejected while the booking goes
 * on are refunded at once.
 *
 * `confirmedCode` is read off a slip and typed by the receiver; a difference from the booking is
 * `BOOKING_CODE_MISMATCH` (wrong booking opened) and nothing is recorded.
 */
export const recordIntakeBodySchema = z
  .object({
    confirmedCode: z.string().trim().toUpperCase().pipe(bookingCodeSchema),
    samples: z.array(sampleIntakeInputSchema).min(1).max(10),
    note: longTextSchema.optional(),
    /** Uploads of kind `intake_photo`. */
    photoFileIds: fileIdsSchema.default([]),
  })
  .superRefine((v, ctx) => {
    const ids = v.samples.map((s) => s.sampleId);
    if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', path: ['samples'], message: 'Each sample once' });
  });
export type RecordIntakeBody = z.infer<typeof recordIntakeBodySchema>;

/**
 * `POST /bookings/:id/deviation/consent`: the buyer answers a `DEVIATION_PENDING` booking:
 * the samples in `sampleIds` are tested despite their deviation; every other sample in deviation
 * is declined and refunded in full. With none consented to, use `POST /bookings/:id/deviation/decline`.
 */
export const consentDeviationBodySchema = z.object({
  sampleIds: z
    .array(idSchema)
    .min(1)
    .max(10)
    .refine((ids) => new Set(ids).size === ids.length, { message: 'Each sample once' }),
});
export type ConsentDeviationBody = z.infer<typeof consentDeviationBodySchema>;
