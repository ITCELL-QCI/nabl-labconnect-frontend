/** Disputes: the buyer's form, the admin's closing note, the lab's clarify/settle, and their wording. */
import {
  clarifyDisputeBodySchema,
  closeDisputeBodySchema,
  raiseDisputeBodySchema,
  settleDisputeBodySchema,
  type DisputeReason,
  type DisputeStatus,
} from '@/contract';
import { contractResolver } from '@/lib/forms';

export const DISPUTE_REASON_LABEL: Record<DisputeReason, string> = {
  result_looks_wrong: 'Result looks wrong',
  sample_details_incorrect: 'Sample details incorrect',
  missing_test: 'Missing test',
  wrong_test_performed: 'Wrong test performed',
  other: 'Other',
};

export const DISPUTE_STATUS: Record<DisputeStatus, { label: string; tone: 'bad' | 'neutral' }> = {
  open: { label: 'Under review', tone: 'bad' },
  closed: { label: 'Closed', tone: 'neutral' },
};

export interface RaiseDisputeValues {
  reason: DisputeReason;
  note: string;
}

export const RAISE_DISPUTE_DEFAULTS: RaiseDisputeValues = { reason: 'result_looks_wrong', note: '' };

export const raiseDisputeResolver = contractResolver(raiseDisputeBodySchema, (values: RaiseDisputeValues) => ({
  reason: values.reason,
  note: values.note,
}));

export interface CloseDisputeValues {
  adminNote: string;
}

export const closeDisputeResolver = contractResolver(closeDisputeBodySchema, (values: CloseDisputeValues) => ({
  adminNote: values.adminNote,
}));

export interface ClarifyDisputeValues {
  message: string;
}

export const clarifyDisputeResolver = contractResolver(clarifyDisputeBodySchema, (values: ClarifyDisputeValues) => ({
  message: values.message,
}));

export interface SettleDisputeValues {
  note: string;
}

export const settleDisputeResolver = contractResolver(settleDisputeBodySchema, (values: SettleDisputeValues) => ({
  // The note is optional; an empty box settles the dispute without one.
  note: values.note.trim() === '' ? undefined : values.note,
}));
