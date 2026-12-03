/** Disputes: the buyer's form, the admin's closing note, and their wording. */
import {
  closeDisputeBodySchema,
  raiseDisputeBodySchema,
  type DisputeReason,
  type DisputeStatus,
} from '@/contract';
import { contractResolver } from '@/lib/forms';

export const DISPUTE_REASON_LABEL: Record<DisputeReason, string> = {
  result_looks_wrong: 'Result looks wrong',
  wrong_sample_tested: 'Wrong sample tested',
  report_details_incorrect: 'Report details incorrect',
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
