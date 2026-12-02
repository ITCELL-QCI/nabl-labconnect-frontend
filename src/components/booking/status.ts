import {
  PROGRESS_STEPS,
  PROGRESS_STEP_LABELS,
  isExit,
  isTerminal,
  progressIndex,
  type BookingStatus,
  type Role,
} from '@/contract';
import type { ChipTone } from '@/components/ui';

/** Labels of the seven stages of the progress track, in order (from the contract). */
export const STAGES: readonly string[] = PROGRESS_STEPS.map((step) => PROGRESS_STEP_LABELS[step]);
export const LAST_STAGE = STAGES.length - 1;

export interface BookingStatusMeta {
  /** Wording shown in the status chip. */
  label: string;
  tone: ChipTone;
}

/**
 * Label and chip tone per booking status: the prototype's `ST` map, without REPORT_PENDING
 * (there is no separate sign-off step any more). Which stage a status sits at, and which
 * statuses are exits, come from the contract (`progressIndex`, `isExit`).
 * Keyed by the contract's BookingStatus, so a new status fails the type check until it is added here.
 */
export const BOOKING_STATUS_META: Record<BookingStatus, BookingStatusMeta> = {
  REQUESTED: { label: 'Awaiting lab', tone: 'info' },
  COUNTERED: { label: 'Lab proposed changes', tone: 'warn' },
  ACCEPTED: { label: 'Awaiting payment', tone: 'warn' },
  PAID: { label: 'Ready to send', tone: 'accent' },
  SHIPPED: { label: 'In transit', tone: 'info' },
  AWAITING_DROP: { label: 'Drop-off planned', tone: 'info' },
  DEVIATION_PENDING: { label: 'Awaiting buyer consent', tone: 'warn' },
  IN_TESTING: { label: 'Testing', tone: 'info' },
  RELEASED: { label: 'Report released', tone: 'good' },
  DISPUTED: { label: 'Disputed', tone: 'bad' },
  CLOSED: { label: 'Closed', tone: 'neutral' },
  REJECTED: { label: 'Rejected by lab', tone: 'bad' },
  EXPIRED: { label: 'Expired', tone: 'bad' },
  WITHDRAWN: { label: 'Withdrawn', tone: 'neutral' },
  CANCELLED: { label: 'Cancelled', tone: 'bad' },
  INTAKE_REJECTED: { label: 'Rejected at intake', tone: 'bad' },
};

/** True for the five end states that are not a normal completion. */
export const isExitStatus = isExit;

/** True while the booking still needs something to happen. */
export function isActiveStatus(status: BookingStatus): boolean {
  return !isTerminal(status);
}

/** Chip wording. The buyer sees a deviation as something they must answer. */
export function statusLabel(status: BookingStatus, viewer?: Role): string {
  if (viewer === 'buyer' && status === 'DEVIATION_PENDING') return 'Needs your consent';
  return BOOKING_STATUS_META[status].label;
}

/**
 * Stage index (0 to 6) for the track. For an exit, pass the status the booking held just
 * before it ended, so the track can show where it stopped.
 */
export function stageOf(status: BookingStatus, exitedFrom?: BookingStatus | null): number {
  return progressIndex(status, exitedFrom);
}
