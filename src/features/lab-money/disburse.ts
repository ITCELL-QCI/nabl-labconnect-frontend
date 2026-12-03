/**
 * Whether the lab can take a payout now, and the Disburse form: an amount in rupees, at most the
 * available balance. Pure, so it is unit tested without a browser.
 */
import { z } from 'zod';
import { createPayoutBodySchema, type LabBalance, type LedgerAccount, type LedgerEntryType, type PayoutStatus } from '@/contract';
import { contractResolver, paiseToRupees, rupeesToPaise } from '@/lib/forms';
import { formatINR } from '@/lib/format';

export interface DisburseState {
  /** The Disburse button is enabled. */
  enabled: boolean;
  /** Why it is not, shown next to the disabled button. `null` when enabled. */
  reason: string | null;
}

/**
 * Disbursing needs a verified bank account and something available. The bank account is checked
 * first: it is the one the lab can do something about.
 */
export function disburseState(balance: Pick<LabBalance, 'availablePaise' | 'bankAccountVerified'>): DisburseState {
  if (!balance.bankAccountVerified) {
    return {
      enabled: false,
      reason:
        'Your bank account is not verified yet. Add it under Lab profile; Lab Connect verifies it before the first payout.',
    };
  }
  if (balance.availablePaise <= 0) {
    return {
      enabled: false,
      reason: 'Nothing is available yet. A booking’s share becomes available when you release its report.',
    };
  }
  return { enabled: true, reason: null };
}

/** What the Disburse form's input holds: rupees as typed. */
export interface DisburseFormValues {
  amountPaise: string;
}

export function disburseDefaults(availablePaise: number): DisburseFormValues {
  return { amountPaise: paiseToRupees(availablePaise) };
}

/** The request body for the typed amount. An empty input is NaN, so the schema asks for an amount. */
export function toPayoutBody(values: DisburseFormValues) {
  return { amountPaise: rupeesToPaise(values.amountPaise) ?? Number.NaN };
}

/** The contract's payout body, with the amount required and at most the available balance. */
export function payoutSchemaFor(availablePaise: number) {
  return createPayoutBodySchema.extend({ amountPaise: z.int('Enter an amount in rupees').min(1, 'Enter an amount above ₹0') }).refine(
    (body) => body.amountPaise <= availablePaise,
    { message: `At most ${formatINR(availablePaise)}, your available balance`, path: ['amountPaise'] },
  );
}

export function disburseResolver(availablePaise: number) {
  return contractResolver(payoutSchemaFor(availablePaise), toPayoutBody);
}

/* ---------- wording ---------- */

export const LAB_ACCOUNT_LABEL: Record<LedgerAccount, string> = {
  lab_pending: 'Pending',
  lab_available: 'Available',
  platform: 'Platform',
  tax: 'Tax',
};

export const LEDGER_TYPE_LABEL: Record<LedgerEntryType, string> = {
  payment: 'Payment received',
  completion_release: 'Report released',
  commission: 'Commission',
  refund: 'Refund to buyer',
  payout: 'Payout to bank',
};

export const PAYOUT_STATUS: Record<PayoutStatus, { label: string; tone: 'info' | 'good' | 'bad' }> = {
  processing: { label: 'Processing', tone: 'info' },
  paid: { label: 'Paid', tone: 'good' },
  failed: { label: 'Failed', tone: 'bad' },
};

/** A ledger line's amount with its direction: credits positive, debits negative. */
export function signedAmount(entry: { debitPaise: number; creditPaise: number }): number {
  return entry.creditPaise - entry.debitPaise;
}
