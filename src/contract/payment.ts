// GENERATED FILE. Do not edit.
// Source: lab-connect-api/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Payment: the price breakdown, starting a payment, the gateway webhook, and invoices.
 * The booking moves to `PAID` only when the webhook reports the capture, never
 * from the browser.
 */
import { z } from 'zod';
import {
  bpsSchema,
  idSchema,
  invoiceTypeSchema,
  pageQuerySchema,
  paginated,
  paiseSchema,
  paymentMethodSchema,
  paymentStatusSchema,
  refundStatusSchema,
  refundTriggerSchema,
  signedLinkSchema,
  signedPaiseSchema,
  timestampSchema,
} from './common';
import { WEBHOOK_EVENT_STATUSES } from './enums';

/* ---------- price breakdown ---------- */

/**
 * The amounts of a booking (PLAN A5), as stored on it. Computed by
 * `computeAmounts` in `money.ts` with the rates copied at request time.
 *
 * Role visibility: `commissionRateBps`, `commissionPaise` and `labNetPaise` are
 * sent to the lab and the admin only; `platformRevenuePaise` to the admin only.
 * The buyer never receives them: the keys are absent, not null.
 */
export const priceBreakdownSchema = z.object({
  /** Sum of the line prices: all tests on one sample. */
  unitSumPaise: paiseSchema,
  sampleCount: z.int().min(1),
  /** The accepted counter's adjustment for the whole booking; 0 without one. May be negative. */
  priceAdjustmentPaise: signedPaiseSchema,
  /** `unitSum × sampleCount + priceAdjustment`. */
  testsPaise: paiseSchema,
  gstRateBps: bpsSchema,
  gstPaise: paiseSchema,
  platformFeeRateBps: bpsSchema,
  platformFeePaise: paiseSchema,
  platformFeeGstPaise: paiseSchema,
  /** What the buyer pays. */
  totalPaise: paiseSchema,
  /** Lab and admin only. */
  commissionRateBps: bpsSchema.optional(),
  /** Lab and admin only. */
  commissionPaise: paiseSchema.optional(),
  /** Lab and admin only: tests + gst − commission. */
  labNetPaise: paiseSchema.optional(),
  /** Admin only: platform fee + commission. */
  platformRevenuePaise: paiseSchema.optional(),
});
export type PriceBreakdown = z.infer<typeof priceBreakdownSchema>;

/* ---------- payment ---------- */

/** The booking's payment as shown on the booking page. Only a captured payment appears there. */
export const paymentSummarySchema = z.object({
  id: idSchema,
  status: paymentStatusSchema,
  method: paymentMethodSchema.nullable(),
  amountPaise: paiseSchema,
  /** Buyer and admin only. */
  gatewayRef: z.string().optional(),
  paidAt: timestampSchema.nullable(),
});
export type PaymentSummary = z.infer<typeof paymentSummarySchema>;

/** The booking's refund, if a rule created one. */
export const refundSummarySchema = z.object({
  id: idSchema,
  trigger: refundTriggerSchema,
  /** Returned to the buyer. */
  amountPaise: paiseSchema,
  /** Kept as cancellation or intake handling fee. `amountPaise + feeWithheldPaise` is the total paid. */
  feeWithheldPaise: paiseSchema,
  status: refundStatusSchema,
  createdAt: timestampSchema,
  processedAt: timestampSchema.nullable(),
});
export type RefundSummary = z.infer<typeof refundSummarySchema>;

/**
 * `POST /bookings/:id/payments`: the buyer starts a payment for an `ACCEPTED`
 * booking. `idempotencyKey` is a UUID the client makes once per "Pay now" click;
 * repeating the request with the same key returns the same order.
 * After `pay_by` the answer is `DEADLINE_PASSED`.
 */
export const createPaymentBodySchema = z.object({
  method: paymentMethodSchema,
  idempotencyKey: idSchema,
});
export type CreatePaymentBody = z.infer<typeof createPaymentBodySchema>;

/** `POST /bookings/:id/payments` response. Send the browser to `checkoutUrl`. */
export const paymentOrderSchema = z.object({
  paymentId: idSchema,
  bookingId: idSchema,
  status: paymentStatusSchema,
  amountPaise: paiseSchema,
  method: paymentMethodSchema,
  gatewayRef: z.string(),
  checkoutUrl: z.url(),
  payBy: timestampSchema,
});
export type PaymentOrder = z.infer<typeof paymentOrderSchema>;

/* ---------- webhook ---------- */

/** Header carrying the hex HMAC-SHA256 of the raw request body, keyed with the gateway secret. */
export const PAYMENT_WEBHOOK_SIGNATURE_HEADER = 'x-gateway-signature';

export const PAYMENT_WEBHOOK_EVENT_TYPES = ['payment.captured', 'payment.failed'] as const;
export type PaymentWebhookEventType = (typeof PAYMENT_WEBHOOK_EVENT_TYPES)[number];

/**
 * `POST /webhooks/payment`: called by the payment gateway, not by the web app.
 * Public, but refused with `WEBHOOK_SIGNATURE_INVALID` unless the signature
 * header matches. `eventId` makes delivery idempotent: a repeat is answered with
 * `status: 'ignored'` and changes nothing.
 */
export const paymentWebhookBodySchema = z.object({
  eventId: z.string().min(1).max(200),
  type: z.enum(PAYMENT_WEBHOOK_EVENT_TYPES),
  /** The order reference returned as `gatewayRef` by `POST /bookings/:id/payments`. */
  gatewayRef: z.string().min(1).max(200),
  amountPaise: paiseSchema,
  method: paymentMethodSchema.optional(),
  occurredAt: timestampSchema,
});
export type PaymentWebhookBody = z.infer<typeof paymentWebhookBodySchema>;

export const paymentWebhookResponseSchema = z.object({
  received: z.literal(true),
  status: z.enum(WEBHOOK_EVENT_STATUSES),
});
export type PaymentWebhookResponse = z.infer<typeof paymentWebhookResponseSchema>;

/* ---------- invoices ---------- */

export const invoiceSchema = z.object({
  id: idSchema,
  type: invoiceTypeSchema,
  number: z.string(),
  amountPaise: paiseSchema,
  issuedAt: timestampSchema,
  /** `null` while the PDF is still being generated. */
  download: signedLinkSchema.nullable(),
});
export type Invoice = z.infer<typeof invoiceSchema>;

/** `GET /bookings/:id/invoices` query. */
export const listInvoicesQuerySchema = pageQuerySchema;
export type ListInvoicesQuery = z.infer<typeof listInvoicesQuerySchema>;

/**
 * `GET /bookings/:id/invoices` response. The buyer and the admin get all three
 * types (proforma after acceptance, lab tax invoice and platform fee invoice
 * after payment); the lab gets `proforma` and `lab_tax` only.
 */
export const invoiceListSchema = paginated(invoiceSchema);
export type InvoiceList = z.infer<typeof invoiceListSchema>;
