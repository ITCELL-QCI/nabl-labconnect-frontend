'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import type { MockGatewayCompleteBody, PaymentMethod } from '@/contract';
import { callApi } from '@/lib/api';

export const paymentKeys = {
  invoices: (bookingId: string) => ['bookings', 'invoices', bookingId] as const,
  order: (orderId: string) => ['mock-gateway', 'order', orderId] as const,
};

/** A new idempotency key: one per "Pay now" click, so a repeated request returns the same order. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** Starts a payment for an accepted booking and sends the browser to the gateway's checkout page. */
export function useStartPayment() {
  return useMutation({
    mutationFn: (input: { bookingId: string; method: PaymentMethod; idempotencyKey: string }) =>
      callApi('bookingPaymentCreate', {
        params: { id: input.bookingId },
        body: { method: input.method, idempotencyKey: input.idempotencyKey },
      }),
    onSuccess: (order) => window.location.assign(order.checkoutUrl),
  });
}

/** The booking's invoices. Their download links are short-lived, so they are fetched again on every visit. */
export function useInvoices(bookingId: string, enabled: boolean) {
  return useQuery({
    queryKey: paymentKeys.invoices(bookingId),
    queryFn: () => callApi('bookingInvoicesList', { params: { id: bookingId }, query: { pageSize: 50 } }),
    enabled,
  });
}

/** The order the mock checkout page shows. */
export function useMockOrder(orderId: string | null) {
  return useQuery({
    queryKey: paymentKeys.order(orderId ?? ''),
    queryFn: () => callApi('mockGatewayOrderGet', { params: { orderId: orderId ?? '' } }),
    enabled: Boolean(orderId),
    retry: false,
  });
}

/** "Pay" or "Simulate failed payment" on the mock checkout page. */
export function useCompleteMockOrder() {
  return useMutation({
    mutationFn: (input: { orderId: string; body: MockGatewayCompleteBody }) =>
      callApi('mockGatewayComplete', { params: { orderId: input.orderId }, body: input.body }),
  });
}
