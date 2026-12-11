// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Disputes and ratings. A dispute never moves money: the admin closes it with a note.
 */
import { z } from 'zod';
import {
  bookingRefSchema,
  disputeReasonSchema,
  disputeStatusSchema,
  idSchema,
  longTextSchema,
  pageQuerySchema,
  paginated,
  timestampSchema,
} from './common';

/** The booking's dispute, as shown to its buyer, its lab and the admin. */
export const disputeSchema = z.object({
  id: idSchema,
  reason: disputeReasonSchema,
  /** The buyer's description. */
  note: z.string(),
  status: disputeStatusSchema,
  raisedAt: timestampSchema,
  /** The closing note — the admin's, or the lab's when it settled; `null` while open or when none was given. */
  adminNote: z.string().nullable(),
  /** Who closed it: `admin` (reviewed and closed) or `lab` (settled it directly, section 7.2); `null` while open. */
  closedByRole: z.enum(['lab', 'admin']).nullable(),
  closedAt: timestampSchema.nullable(),
});
export type Dispute = z.infer<typeof disputeSchema>;

/**
 * `POST /bookings/:id/dispute`: the buyer disputes a `RELEASED` booking before
 * `disputeUntil`; later it is `DEADLINE_PASSED`. One dispute per booking.
 */
export const raiseDisputeBodySchema = z.object({
  reason: disputeReasonSchema,
  note: longTextSchema,
});
export type RaiseDisputeBody = z.infer<typeof raiseDisputeBodySchema>;

export const ratingSchema = z.object({
  stars: z.int().min(1).max(5),
  comment: z.string().nullable(),
  createdAt: timestampSchema,
});
export type Rating = z.infer<typeof ratingSchema>;

/**
 * `POST /bookings/:id/rating`: the buyer rates the lab once the report is out
 * (`RELEASED`, `DISPUTED` or `CLOSED`). One rating per booking: sending again
 * replaces it, and the lab's average is recomputed.
 */
export const rateBookingBodySchema = z.object({
  stars: z.int().min(1).max(5),
  comment: z.string().trim().min(1).max(1000).optional(),
});
export type RateBookingBody = z.infer<typeof rateBookingBodySchema>;

/** A dispute in the admin's list. */
export const adminDisputeSchema = disputeSchema.extend({
  booking: bookingRefSchema,
  labSiteId: idSchema,
  labName: z.string(),
  buyerOrgName: z.string(),
  raisedByName: z.string(),
  closedByName: z.string().nullable(),
});
export type AdminDispute = z.infer<typeof adminDisputeSchema>;

/** `GET /admin/disputes` query. Open disputes first, oldest first. */
export const listDisputesQuerySchema = pageQuerySchema.extend({
  status: disputeStatusSchema.optional(),
});
export type ListDisputesQuery = z.infer<typeof listDisputesQuerySchema>;

export const adminDisputeListSchema = paginated(adminDisputeSchema);
export type AdminDisputeList = z.infer<typeof adminDisputeListSchema>;

/**
 * `POST /admin/disputes/:id/close`: closes the dispute and moves the booking
 * from `DISPUTED` to `CLOSED`. The note is shown to the buyer and the lab.
 * A dispute that is not open is `DISPUTE_ALREADY_CLOSED`.
 */
export const closeDisputeBodySchema = z.object({
  adminNote: longTextSchema,
});
export type CloseDisputeBody = z.infer<typeof closeDisputeBodySchema>;

/**
 * `POST /bookings/:id/dispute/clarify`: the lab posts a clarification on the
 * booking's open dispute (section 7.1). It is added to the timeline and the buyer
 * is notified; the booking stays `DISPUTED`. More than one clarification is
 * allowed. A dispute that is not open is `DISPUTE_ALREADY_CLOSED`.
 */
export const clarifyDisputeBodySchema = z.object({
  message: longTextSchema,
});
export type ClarifyDisputeBody = z.infer<typeof clarifyDisputeBodySchema>;

/**
 * `POST /bookings/:id/dispute/settle`: the lab settles the booking's open dispute
 * itself (section 7.2), moving the booking from `DISPUTED` to `CLOSED`. The
 * optional note is shown to the buyer and the admin. A dispute that is not open is
 * `DISPUTE_ALREADY_CLOSED`.
 */
export const settleDisputeBodySchema = z.object({
  note: longTextSchema.optional(),
});
export type SettleDisputeBody = z.infer<typeof settleDisputeBodySchema>;
