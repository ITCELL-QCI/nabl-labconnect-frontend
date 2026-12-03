'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { BookingDetail, RefundTrigger } from '@/contract';
import { Banner, Button, Checkbox, Field, FormError, KeyValue, Modal, Textarea, useToast } from '@/components/ui';
import { FLAG_LABEL, REFUND_TRIGGER_LABEL } from '@/features/booking/labels';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatINR } from '@/lib/format';
import { adminCancelResolver, clearFlagsDefaults, clearFlagsResolver } from './forms';
import { useAdminBookingAction, useProcessRefund } from './hooks';

/** Cancel a paid booking with a full refund. The API allows it from `PAID` up to `IN_TESTING`. */
export function AdminCancelDialog({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const act = useAdminBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: adminCancelResolver, defaultValues: { reason: '' } });
  const paid = booking.payment?.amountPaise ?? booking.price.totalPaise;

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'cancel', id: booking.id, body },
      {
        onSuccess: (cancelled) => {
          toast(`${booking.code} cancelled. Refund of ${formatINR(cancelled.refund?.amountPaise ?? paid)} created.`);
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['reason'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Cancel ${booking.code} with a full refund?`}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Keep booking
          </Button>
          <Button type="submit" variant="danger" disabled={act.isPending}>
            {act.isPending ? 'Cancelling…' : 'Cancel with full refund'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px]">
        <b>The buyer gets back the full {formatINR(paid)}</b>, taken from the lab’s pending share. The buyer and the lab are
        told, and the cancellation is logged with your name. Process the refund afterwards under Refunds.
      </p>
      <Field label="Reason" hint="Shown to the buyer and the lab." error={errors.reason?.message}>
        <Textarea placeholder="Lab’s NABL accreditation for this test was suspended." {...register('reason')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** Mark some or all of the booking's flags resolved, with an optional note. */
export function ClearFlagsDialog({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const act = useAdminBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const flags = booking.flags;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: clearFlagsResolver(flags), defaultValues: clearFlagsDefaults(flags) });

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'clear_flags', id: booking.id, body },
      {
        onSuccess: () => {
          toast(body.flags && body.flags.length === 1 ? 'Flag cleared' : 'Flags cleared');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['note'])),
      },
    );
  });

  const flagsError = (errors as { flags?: { message?: string } }).flags?.message;

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title="Mark flags resolved"
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={act.isPending}>
            {act.isPending ? 'Saving…' : 'Mark resolved'}
          </Button>
        </>
      }
    >
      <fieldset className="mb-[14px] grid gap-2">
        <legend className="mb-2 text-[13px] font-medium text-muted">Flags on {booking.code}</legend>
        {flags.map((flag) => (
          <Checkbox key={flag} {...register(`selected.${flag}`)}>
            {FLAG_LABEL[flag]}
          </Checkbox>
        ))}
        {flagsError ? <FormError className="mt-0">Tick at least one flag.</FormError> : null}
      </fieldset>
      <Field label="Note" optional hint="Added to the booking’s activity." error={errors.note?.message}>
        <Textarea placeholder="Courier confirmed delivery; the lab will check it in today." {...register('note')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

export interface RefundToProcess {
  id: string;
  trigger: RefundTrigger;
  amountPaise: number;
  feeWithheldPaise: number;
}

/** Send a pending refund through the payment gateway. */
export function ProcessRefundDialog({
  refund,
  bookingId,
  bookingCode,
  buyerName,
  onClose,
}: {
  refund: RefundToProcess;
  bookingId: string;
  bookingCode: string;
  buyerName: string;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const process = useProcessRefund();
  return (
    <Modal
      open
      onClose={onClose}
      title={`Process the refund for ${bookingCode}?`}
      footer={
        <>
          <Button onClick={onClose} disabled={process.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={process.isPending}
            onClick={() =>
              process.mutate(
                { id: refund.id, bookingId },
                {
                  onSuccess: (done) => {
                    toast(`Refund of ${formatINR(done.amountPaise)} processed`);
                    onClose();
                  },
                },
              )
            }
          >
            {process.isPending ? 'Processing…' : `Refund ${formatINR(refund.amountPaise)}`}
          </Button>
        </>
      }
    >
      <KeyValue
        className="mt-0"
        items={[
          { label: 'To', value: buyerName },
          { label: 'Why', value: REFUND_TRIGGER_LABEL[refund.trigger] },
          { label: 'Refund', value: <b>{formatINR(refund.amountPaise)}</b> },
          refund.feeWithheldPaise > 0 && { label: 'Fee kept', value: formatINR(refund.feeWithheldPaise) },
        ]}
      />
      <Banner tone="info" flush>
        The money goes back to the buyer’s original payment method through the gateway, and the buyer is told.
      </Banner>
      <FormError>{process.isError ? errorMessage(process.error) : null}</FormError>
    </Modal>
  );
}
