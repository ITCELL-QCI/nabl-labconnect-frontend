'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { DISPUTE_REASONS, type BookingDetail, type Dispute, type Role } from '@/contract';
import {
  Banner,
  Button,
  Chip,
  Field,
  FormError,
  KeyValue,
  Modal,
  Panel,
  PanelBody,
  PanelHeader,
  Select,
  StarRating,
  Textarea,
  useToast,
} from '@/components/ui';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatDate, formatDateTime } from '@/lib/format';
import {
  DISPUTE_REASON_LABEL,
  DISPUTE_STATUS,
  RAISE_DISPUTE_DEFAULTS,
  clarifyDisputeResolver,
  closeDisputeResolver,
  raiseDisputeResolver,
  settleDisputeResolver,
} from './forms';
import { useClarifyDispute, useCloseDispute, useRaiseDispute, useRateBooking, useSettleDispute } from './hooks';

/** The buyer disputes the released report, before the dispute window ends. */
export function RaiseDisputeDialog({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const raise = useRaiseDispute();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: raiseDisputeResolver, defaultValues: RAISE_DISPUTE_DEFAULTS });

  const submit = handleSubmit((body) => {
    setFormError(null);
    raise.mutate(
      { id: booking.id, body },
      {
        onSuccess: () => {
          toast('Dispute raised. Lab Connect replies within 2 working days.');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['reason', 'note'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title="Raise a dispute"
      footer={
        <>
          <Button onClick={onClose} disabled={raise.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={raise.isPending}>
            {raise.isPending ? 'Sending…' : 'Raise dispute'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px] text-muted">
        Lab Connect reviews the report with the lab and closes the dispute with a note to you both.
        {booking.deadlines.disputeUntil ? ` You can raise one until ${formatDate(booking.deadlines.disputeUntil)}.` : ''}
      </p>
      <div className="grid gap-[14px]">
        <Field label="Reason" error={errors.reason?.message}>
          <Select {...register('reason')}>
            {DISPUTE_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {DISPUTE_REASON_LABEL[reason]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="What’s wrong?" error={errors.note?.message}>
          <Textarea placeholder="Our in-house test shows 590 MPa for the same heat." {...register('note')} />
        </Field>
      </div>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The admin closes an open dispute with a note shown to the buyer and the lab. No money moves. */
export function CloseDisputeDialog({
  dispute,
  bookingId,
  bookingCode,
  onClose,
}: {
  dispute: Pick<Dispute, 'id' | 'reason' | 'note'>;
  bookingId: string;
  bookingCode: string;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const close = useCloseDispute();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: closeDisputeResolver, defaultValues: { adminNote: '' } });

  const submit = handleSubmit((body) => {
    setFormError(null);
    close.mutate(
      { id: dispute.id, bookingId, body },
      {
        onSuccess: () => {
          toast(`Dispute on ${bookingCode} closed`);
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['adminNote'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Close the dispute on ${bookingCode}`}
      footer={
        <>
          <Button onClick={onClose} disabled={close.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={close.isPending}>
            {close.isPending ? 'Closing…' : 'Close dispute'}
          </Button>
        </>
      }
    >
      <KeyValue
        className="mt-0"
        items={[
          { label: 'Reason', value: DISPUTE_REASON_LABEL[dispute.reason] },
          { label: 'Buyer wrote', value: `“${dispute.note}”` },
        ]}
      />
      <Banner tone="info" flush className="mb-[14px]">
        Closing a dispute does not move money. If the lab should correct the report, ask it to issue an amendment.
      </Banner>
      <Field label="Decision note" hint="Shown to the buyer and the lab." error={errors.adminNote?.message}>
        <Textarea placeholder="We checked the raw data with the lab; the reported value stands." {...register('adminNote')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The lab clarifies an open dispute (section 7.1): a note added to the timeline; the buyer is told. The booking stays disputed. */
export function ClarifyDisputeDialog({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const clarify = useClarifyDispute();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: clarifyDisputeResolver, defaultValues: { message: '' } });

  const submit = handleSubmit((body) => {
    setFormError(null);
    clarify.mutate(
      { id: booking.id, body },
      {
        onSuccess: () => {
          toast('Clarification sent to the buyer.');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['message'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Clarify the dispute on ${booking.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={clarify.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={clarify.isPending}>
            {clarify.isPending ? 'Sending…' : 'Send clarification'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px] text-muted">
        Explain the result to the buyer. Your note appears on the booking timeline and the buyer is notified. The dispute
        stays open, so you can still issue an amendment or settle it.
      </p>
      <Field label="Clarification" error={errors.message?.message}>
        <Textarea
          placeholder="We re-ran the tensile test on the retained portion; the value stands. The raw data is attached to the report."
          {...register('message')}
        />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The lab settles an open dispute itself (section 7.2): the booking is closed; the buyer and Lab Connect are told. No money moves. */
export function SettleDisputeDialog({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const settle = useSettleDispute();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: settleDisputeResolver, defaultValues: { note: '' } });

  const submit = handleSubmit((body) => {
    setFormError(null);
    settle.mutate(
      { id: booking.id, body },
      {
        onSuccess: () => {
          toast(`Dispute on ${booking.code} settled. The booking is closed.`);
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['note'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Settle the dispute on ${booking.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={settle.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={settle.isPending}>
            {settle.isPending ? 'Settling…' : 'Settle dispute'}
          </Button>
        </>
      }
    >
      <Banner tone="info" flush className="mb-[14px]">
        Settling closes the booking and tells the buyer and Lab Connect. Clarify or issue an amendment first if the buyer
        still needs a response.
      </Banner>
      <Field label="Resolution note" hint="Optional. Shown to the buyer and Lab Connect." error={errors.note?.message}>
        <Textarea placeholder="Reissued the corrected report as version 2 after re-testing." {...register('note')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The buyer's stars on the booking page. A click rates (or re-rates) the lab at once. */
export function RateLab({ booking }: { booking: BookingDetail }) {
  const { toast } = useToast();
  const rate = useRateBooking();
  const [pending, setPending] = useState<number | null>(null);
  const value = pending ?? booking.rating?.stars ?? 0;
  return (
    <span className="inline-flex items-center gap-2">
      {booking.rating ? null : <span className="text-[13px] text-muted">Rate the lab</span>}
      <StarRating
        label="Rate the lab"
        value={value}
        disabled={rate.isPending}
        onRate={(stars) => {
          setPending(stars);
          rate.mutate(
            { id: booking.id, body: { stars } },
            {
              onSuccess: () => toast('Thanks for rating the lab'),
              onError: (error) => toast(errorMessage(error), { tone: 'bad' }),
              onSettled: () => setPending(null),
            },
          );
        }}
      />
      {booking.rating ? <span className="text-[13px] text-muted">You rated {booking.rating.stars} of 5</span> : null}
    </span>
  );
}

/** The booking's dispute (reason, the buyer's note, status, the admin's closing note) and the buyer's rating. */
export function FeedbackPanel({ booking, role }: { booking: BookingDetail; role: Role }) {
  const { dispute, rating } = booking;
  if (!dispute && !(rating && role !== 'buyer')) return null;
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">{dispute ? 'Dispute' : 'Rating'}</h2>
        {dispute ? <Chip tone={DISPUTE_STATUS[dispute.status].tone}>{DISPUTE_STATUS[dispute.status].label}</Chip> : null}
      </PanelHeader>
      <PanelBody>
        <KeyValue
          className="my-0"
          items={[
            dispute && { label: 'Reason', value: DISPUTE_REASON_LABEL[dispute.reason] },
            dispute && { label: 'Buyer wrote', value: `“${dispute.note}”` },
            dispute && { label: 'Raised', value: formatDateTime(dispute.raisedAt) },
            dispute?.adminNote
              ? { label: dispute.closedByRole === 'lab' ? 'Lab’s resolution' : 'Lab Connect’s decision', value: dispute.adminNote }
              : null,
            dispute?.closedAt
              ? { label: dispute.closedByRole === 'lab' ? 'Settled by the lab' : 'Closed', value: formatDateTime(dispute.closedAt) }
              : null,
            rating && role !== 'buyer'
              ? {
                  label: 'Buyer’s rating',
                  value: (
                    <>
                      <StarRating value={rating.stars} size={16} label="Buyer’s rating" />
                      {rating.comment ? <span className="mt-1 block">“{rating.comment}”</span> : null}
                    </>
                  ),
                }
              : null,
          ]}
        />
        {dispute?.status === 'open' ? (
          <p className="mt-[10px] text-[13px] text-muted">
            {role === 'buyer'
              ? 'Lab Connect replies within 2 working days.'
              : role === 'lab'
                ? 'Clarify, issue an amendment, or settle the dispute using the actions above.'
                : 'Close it with a note once you have reviewed it with the lab.'}
          </p>
        ) : null}
      </PanelBody>
    </Panel>
  );
}
