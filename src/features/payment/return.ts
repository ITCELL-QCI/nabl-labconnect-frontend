/**
 * Coming back from the payment gateway. The booking changes only when the gateway's webhook
 * reaches the API, a moment after the checkout page answers, so the booking page says
 * "confirming" and refreshes until the status moves. The checkout page adds `?payment=` to the
 * return address so the booking page knows what was tried.
 */
import type { BookingStatus, PaymentStatus } from '@/contract';

export const PAYMENT_PARAM = 'payment';
export type PaymentReturn = 'paid' | 'failed';

/** How long the booking page keeps refreshing quickly before saying the confirmation is slow. */
export const CONFIRM_PATIENCE_MS = 60_000;
/** How often it refreshes meanwhile. */
export const CONFIRM_POLL_MS = 2_000;

export function readPaymentReturn(value: string | null): PaymentReturn | null {
  return value === 'paid' || value === 'failed' ? value : null;
}

/** The return address with `?payment=paid|failed` added (any earlier value replaced). */
export function returnHref(returnUrl: string, status: PaymentStatus): string {
  const url = new URL(returnUrl);
  url.searchParams.set(PAYMENT_PARAM, status === 'captured' ? 'paid' : 'failed');
  return url.toString();
}

export type PaymentNotice = 'confirming' | 'slow' | 'failed' | 'received';

/**
 * What the booking page says after a return from the gateway:
 * - `confirming`: paid at the gateway, booking still `ACCEPTED`; keep refreshing
 * - `slow`: the same after `CONFIRM_PATIENCE_MS`
 * - `received`: the booking moved on (it is `PAID` or later)
 * - `failed`: the attempt failed and the booking can still be paid
 * Null when there is nothing to say.
 */
export function paymentNotice(
  returned: PaymentReturn | null,
  status: BookingStatus,
  waitedMs: number,
): PaymentNotice | null {
  if (!returned) return null;
  if (status !== 'ACCEPTED') return returned === 'paid' ? 'received' : null;
  if (returned === 'failed') return 'failed';
  return waitedMs >= CONFIRM_PATIENCE_MS ? 'slow' : 'confirming';
}
