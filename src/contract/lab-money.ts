// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * The lab's money: balances, its ledger, and disbursement.
 * A balance is always the sum of the lab's ledger entries; none is stored.
 */
import { z } from 'zod';
import {
  bookingRefSchema,
  dateSchema,
  idSchema,
  ledgerAccountSchema,
  ledgerEntryTypeSchema,
  pageQuerySchema,
  paginated,
  paiseSchema,
  payoutStatusSchema,
  timestampSchema,
} from './common';

/** `GET /lab/balance` response. */
export const labBalanceSchema = z.object({
  /** Paid bookings whose report is not released yet (`lab_pending`). Refunds come out of this. */
  pendingPaise: paiseSchema,
  /** Released and not yet disbursed (`lab_available`): the most a payout can be. */
  availablePaise: paiseSchema,
  /** Total of payouts that are `processing` or `paid`. */
  paidOutPaise: paiseSchema,
  bankAccountVerified: z.boolean(),
  /** `availablePaise > 0` and the bank account is verified. */
  canDisburse: z.boolean(),
});
export type LabBalance = z.infer<typeof labBalanceSchema>;

/** One ledger line. Exactly one of `debitPaise` and `creditPaise` is non-zero. */
export const ledgerEntrySchema = z.object({
  id: idSchema,
  account: ledgerAccountSchema,
  type: ledgerEntryTypeSchema,
  debitPaise: paiseSchema,
  creditPaise: paiseSchema,
  /** `null` for a payout, which is not tied to one booking. */
  booking: bookingRefSchema.nullable(),
  /** Set on `payout` entries. */
  payoutId: idSchema.nullable(),
  createdAt: timestampSchema,
});
export type LedgerEntry = z.infer<typeof ledgerEntrySchema>;

/** The lab's two accounts. */
export const LAB_LEDGER_ACCOUNTS = ['lab_pending', 'lab_available'] as const;

/** `GET /lab/ledger` query. Newest first. Only the lab's own `lab_pending` and `lab_available` entries. */
export const listLabLedgerQuerySchema = pageQuerySchema.extend({
  account: z.enum(LAB_LEDGER_ACCOUNTS).optional(),
  type: ledgerEntryTypeSchema.optional(),
  /** Entries created on or after this date. */
  from: dateSchema.optional(),
  /** Entries created on or before this date. */
  to: dateSchema.optional(),
});
export type ListLabLedgerQuery = z.infer<typeof listLabLedgerQuerySchema>;

export const labLedgerSchema = paginated(ledgerEntrySchema);
export type LabLedger = z.infer<typeof labLedgerSchema>;

export const payoutSchema = z.object({
  id: idSchema,
  amountPaise: paiseSchema,
  status: payoutStatusSchema,
  /** The bank's reference once the payout adapter answers. */
  bankRef: z.string().nullable(),
  requestedAt: timestampSchema,
  updatedAt: timestampSchema,
});
export type Payout = z.infer<typeof payoutSchema>;

/**
 * `POST /lab/payouts`: "Disburse". Without `amountPaise` the whole available
 * balance is paid out. More than the available balance is
 * `INSUFFICIENT_BALANCE` (also when the balance is zero); an unverified or
 * missing bank account is `BANK_ACCOUNT_NOT_VERIFIED`.
 */
export const createPayoutBodySchema = z.object({
  amountPaise: z.int().min(1).optional(),
});
export type CreatePayoutBody = z.infer<typeof createPayoutBodySchema>;

/** `GET /lab/payouts` query. Newest first. */
export const listPayoutsQuerySchema = pageQuerySchema.extend({
  status: payoutStatusSchema.optional(),
});
export type ListPayoutsQuery = z.infer<typeof listPayoutsQuerySchema>;

export const payoutListSchema = paginated(payoutSchema);
export type PayoutList = z.infer<typeof payoutListSchema>;
