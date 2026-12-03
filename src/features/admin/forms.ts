/** The admin's forms on a booking and on a lab: cancel with a full refund, clear flags, suspend. */
import {
  adminCancelBookingBodySchema,
  clearFlagsBodySchema,
  suspendLabBodySchema,
  type BookingFlag,
} from '@/contract';
import { contractResolver, textOrNull } from '@/lib/forms';

export const adminCancelResolver = contractResolver(adminCancelBookingBodySchema, (values: { reason: string }) => ({
  reason: values.reason,
}));

export const suspendResolver = contractResolver(suspendLabBodySchema, (values: { reason: string }) => ({
  reason: values.reason,
}));

/** Which of the booking's flags are ticked, and an optional note. */
export interface ClearFlagsValues {
  selected: Partial<Record<BookingFlag, boolean>>;
  note: string;
}

export function clearFlagsDefaults(flags: readonly BookingFlag[]): ClearFlagsValues {
  return { selected: Object.fromEntries(flags.map((flag) => [flag, true])), note: '' };
}

/**
 * `POST /admin/bookings/:id/clear-flags`. Every flag ticked sends no list, which clears them all
 * (including any set meanwhile); none ticked sends an empty list, which the schema refuses.
 */
export function toClearFlagsBody(values: ClearFlagsValues, flags: readonly BookingFlag[]) {
  const chosen = flags.filter((flag) => values.selected[flag]);
  return {
    flags: chosen.length === flags.length ? undefined : chosen,
    note: textOrNull(values.note) ?? undefined,
  };
}

export function clearFlagsResolver(flags: readonly BookingFlag[]) {
  return contractResolver(clearFlagsBodySchema, (values: ClearFlagsValues) => toClearFlagsBody(values, flags));
}
