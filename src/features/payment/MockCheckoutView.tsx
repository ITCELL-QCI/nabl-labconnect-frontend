'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { PAYMENT_METHODS, type MockGatewayOutcome, type PaymentMethod } from '@/contract';
import {
  Banner,
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  KeyValue,
  Loading,
  PageHeader,
  Panel,
  PanelBody,
  PanelFooter,
  SegmentedControl,
} from '@/components/ui';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatINR } from '@/lib/format';
import { useCompleteMockOrder, useMockOrder } from './hooks';
import { returnHref } from './return';

/** The method names as the prototype's pay modal shows them. */
export const CHECKOUT_METHOD_LABEL: Record<PaymentMethod, string> = {
  upi: 'UPI',
  card: 'Card',
  netbanking: 'Net banking',
  neft_rtgs: 'NEFT/RTGS',
};

/**
 * The mock payment gateway's checkout page (`/mock-checkout?order=`). It stands in for a real
 * gateway: "Pay" or "Simulate failed payment" asks the API's mock gateway to deliver a signed
 * webhook, then the browser goes back to the booking, which waits for the webhook's effect.
 */
export function MockCheckoutView() {
  const params = useSearchParams();
  const orderId = params.get('order');
  const order = useMockOrder(orderId);
  const complete = useCompleteMockOrder();
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [leaving, setLeaving] = useState(false);

  if (!orderId) {
    return (
      <Panel>
        <EmptyState title="No order to pay.">Start the payment from the booking page.</EmptyState>
      </Panel>
    );
  }
  if (order.isPending) return <Loading />;
  if (order.isError) {
    const missing = isApiError(order.error) && order.error.status === 404;
    return (
      <Panel>
        {missing ? (
          <EmptyState title="Order not found.">It may have expired. Start the payment again from the booking page.</EmptyState>
        ) : (
          <ErrorState title="Could not load the order" onRetry={() => order.refetch()}>
            {errorMessage(order.error)}
          </ErrorState>
        )}
      </Panel>
    );
  }

  const data = order.data;
  const chosen = method ?? data.method ?? 'upi';
  const open = data.status === 'created';
  const busy = complete.isPending || leaving;

  const finish = (outcome: MockGatewayOutcome) =>
    complete.mutate(
      { orderId: data.orderId, body: { outcome, method: chosen } },
      {
        onSuccess: (result) => {
          setLeaving(true);
          window.location.assign(returnHref(result.returnUrl, result.status));
        },
      },
    );

  return (
    <div className="mx-auto max-w-[520px]">
      <PageHeader title="Pay securely" sub={`Simulated payment gateway. ${data.bookingCode} · ${data.labName}`} />
      <Panel>
        <PanelBody>
          {open ? (
            <>
              <Field label="Pay with">
                <SegmentedControl
                  name="method"
                  value={chosen}
                  onChange={setMethod}
                  options={PAYMENT_METHODS.map((value) => ({ value, label: CHECKOUT_METHOD_LABEL[value] }))}
                />
              </Field>
              <KeyValue
                layout="amounts"
                items={[
                  { label: 'Booking', value: data.bookingCode },
                  { label: 'Lab', value: data.labName },
                  { label: 'Pay now', value: formatINR(data.amountPaise), strong: true },
                ]}
              />
              <p className="text-[13px] text-muted">
                This is a test checkout: no money moves. Lab Connect holds the payment until the lab releases your report.
              </p>
            </>
          ) : (
            <Banner tone={data.status === 'captured' ? 'good' : 'warn'} flush>
              {data.status === 'captured'
                ? `This order is already paid (${formatINR(data.amountPaise)}).`
                : 'This payment attempt has ended. Start a new one from the booking page.'}
            </Banner>
          )}
          <FormError>{complete.isError ? errorMessage(complete.error) : null}</FormError>
        </PanelBody>
        <PanelFooter className="justify-end">
          {open ? (
            <>
              <Button disabled={busy} onClick={() => finish('failure')}>
                Simulate failed payment
              </Button>
              <Button variant="primary" disabled={busy} onClick={() => finish('success')}>
                {busy ? 'Processing…' : `Pay ${formatINR(data.amountPaise)}`}
              </Button>
            </>
          ) : (
            <ButtonLink href={`/bookings/${data.bookingId}`} variant="primary">
              Back to the booking
            </ButtonLink>
          )}
        </PanelFooter>
      </Panel>
    </div>
  );
}
