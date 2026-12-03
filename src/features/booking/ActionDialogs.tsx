'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { REJECT_REASONS } from '@/contract';
import { Banner, Button, Field, FieldGrid, FormError, Input, Modal, Select, Textarea, useToast } from '@/components/ui';
import { alternativesHref } from '@/features/search/url';
import { applyApiError, errorMessage } from '@/lib/forms';
import { addDays, formatDate, formatDateTime, todayInKolkata } from '@/lib/format';
import {
  COUNTER_DEFAULTS,
  COUNTER_FIELDS,
  REJECT_DEFAULTS,
  cancelResolver,
  counterResolver,
  rejectResolver,
} from './forms';
import { useBookingAction } from './hooks';
import { REJECT_REASON_LABEL } from './labels';
import type { WiredAction } from './next-action';

/** The few facts about a booking the action dialogs need. Both the list row and the detail provide them. */
export interface ActionTarget {
  id: string;
  code: string;
  requestedDate: string;
  qtyPerSample?: string | null;
  lines: readonly { parameter: string; unitPricePaise: number | null }[];
}

interface DialogProps {
  target: ActionTarget;
  onClose: () => void;
}

function RejectDialog({ target, onClose }: DialogProps) {
  const { toast } = useToast();
  const act = useBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({ resolver: rejectResolver, defaultValues: REJECT_DEFAULTS });
  const other = useWatch({ control, name: 'reason' }) === 'other';

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'reject', id: target.id, body },
      {
        onSuccess: () => {
          toast('Request rejected');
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
      title={`Reject request ${target.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={act.isPending}>
            {act.isPending ? 'Rejecting…' : 'Reject request'}
          </Button>
        </>
      }
    >
      <FieldGrid>
        <Field label="Reason" className="col-span-full" error={errors.reason?.message}>
          <Select {...register('reason')}>
            {REJECT_REASONS.map((reason) => (
              <option key={reason} value={reason}>
                {REJECT_REASON_LABEL[reason]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Note to buyer" optional={!other} className="col-span-full" error={errors.note?.message}>
          <Textarea {...register('note')} />
        </Field>
      </FieldGrid>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

function CounterDialog({ target, onClose }: DialogProps) {
  const { toast } = useToast();
  const act = useBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: counterResolver, defaultValues: COUNTER_DEFAULTS });
  const unpriced = target.lines.filter((line) => line.unitPricePaise === null);

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'counter', id: target.id, body },
      {
        onSuccess: () => {
          toast('Proposal sent');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, COUNTER_FIELDS)),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Propose changes to ${target.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={act.isPending}>
            {act.isPending ? 'Sending…' : 'Send proposal'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px] text-muted">
        You can propose changes once. Change the arrival date, the price or the quantity per sample, and leave the rest
        empty. The buyer accepts or declines.
      </p>
      {unpriced.length ? (
        <Banner tone="warn">
          {unpriced.map((line) => line.parameter).join(', ')}: price on request. Add the price for the whole booking
          (all samples) as the price change.
        </Banner>
      ) : null}
      <FieldGrid>
        <Field
          label="New arrival date"
          optional
          hint={`Requested: ${formatDate(target.requestedDate)}`}
          error={errors.proposedDate?.message}
        >
          <Input type="date" min={addDays(todayInKolkata(), 1)} {...register('proposedDate')} />
        </Field>
        <Field
          label="Price change for the booking (₹)"
          optional
          hint="Before GST. Use a minus sign for a discount."
          error={errors.priceAdjustmentPaise?.message}
        >
          <Input inputMode="decimal" placeholder="0" {...register('priceAdjustmentPaise')} />
        </Field>
        <Field
          label="Quantity per sample"
          optional
          hint={target.qtyPerSample ? `Requested: ${target.qtyPerSample}` : undefined}
          className="col-span-full"
          error={errors.proposedQtyPerSample?.message}
        >
          <Input placeholder="3 pieces × 600 mm" {...register('proposedQtyPerSample')} />
        </Field>
        <Field label="Message to buyer" className="col-span-full" error={errors.note?.message}>
          <Textarea placeholder="Our next free slot is 7 Dec." {...register('note')} />
        </Field>
      </FieldGrid>
      <FormError>{errors.root?.message ?? formError}</FormError>
    </Modal>
  );
}

function CancelDialog({ target, onClose }: DialogProps) {
  const { toast } = useToast();
  const act = useBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: cancelResolver, defaultValues: { reason: '' } });

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'cancel', id: target.id, body },
      {
        onSuccess: () => {
          toast('Booking cancelled');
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
      title="Cancel this booking?"
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Keep booking
          </Button>
          <Button type="submit" variant="danger" disabled={act.isPending}>
            {act.isPending ? 'Cancelling…' : 'Cancel booking'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px]">
        Nothing has been paid for {target.code}, so nothing is charged. The lab is told and the slot is released.
      </p>
      <Field label="Reason" error={errors.reason?.message}>
        <Textarea placeholder="We no longer need this test." {...register('reason')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

const CONFIRM = {
  withdraw: {
    title: 'Withdraw this request?',
    text: 'The lab has not answered yet. Withdrawing ends the request; no payment was taken.',
    keep: 'Keep request',
    confirm: 'Withdraw request',
    busy: 'Withdrawing…',
    done: 'Request withdrawn',
  },
  decline_counter: {
    title: 'Decline the lab’s proposal?',
    text: 'Declining ends this request. You can book another lab for the same tests.',
    keep: 'Go back',
    confirm: 'Decline proposal',
    busy: 'Declining…',
    done: 'Proposal declined',
  },
} as const;

function ConfirmDialog({ target, kind, onClose }: DialogProps & { kind: keyof typeof CONFIRM }) {
  const { toast } = useToast();
  const act = useBookingAction();
  const copy = CONFIRM[kind];
  return (
    <Modal
      open
      onClose={onClose}
      title={copy.title}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            {copy.keep}
          </Button>
          <Button
            variant="danger"
            disabled={act.isPending}
            onClick={() =>
              act.mutate(
                { type: kind, id: target.id },
                {
                  onSuccess: () => {
                    toast(copy.done);
                    onClose();
                  },
                },
              )
            }
          >
            {act.isPending ? copy.busy : copy.confirm}
          </Button>
        </>
      }
    >
      <p className="text-[14px]">
        <b>{target.code}.</b> {copy.text}
      </p>
      <FormError>{act.isError ? errorMessage(act.error) : null}</FormError>
    </Modal>
  );
}

type DialogKind = 'reject' | 'counter' | 'cancel' | 'withdraw' | 'decline_counter';

/**
 * Runs the booking actions of this batch from any screen. `start` either acts at once (accept,
 * accept the counter, see other labs) or opens the dialog for it; render `dialogs` once.
 */
export function useBookingActionUi(): {
  start: (action: WiredAction, target: ActionTarget) => void;
  /** The booking an immediate action is running on. */
  busyId: string | null;
  dialogs: ReactNode;
} {
  const router = useRouter();
  const { toast } = useToast();
  const act = useBookingAction();
  const [dialog, setDialog] = useState<{ kind: DialogKind; target: ActionTarget } | null>(null);

  const start = (action: WiredAction, target: ActionTarget) => {
    const onError = (error: unknown) => toast(errorMessage(error), { tone: 'bad' });
    switch (action) {
      case 'accept':
        act.mutate(
          { type: 'accept', id: target.id },
          {
            onSuccess: (booking) =>
              toast(
                booking.deadlines.payBy
                  ? `Accepted. The buyer pays by ${formatDateTime(booking.deadlines.payBy)}.`
                  : 'Accepted. The buyer has been asked to pay.',
              ),
            onError,
          },
        );
        return;
      case 'accept_counter':
        act.mutate(
          { type: 'accept_counter', id: target.id },
          { onSuccess: () => toast('Changes accepted. Pay to confirm the booking.'), onError },
        );
        return;
      case 'alternatives':
        router.push(alternativesHref(target.lines));
        return;
      default:
        setDialog({ kind: action, target });
    }
  };

  const close = () => setDialog(null);
  const dialogs = !dialog ? null : dialog.kind === 'reject' ? (
    <RejectDialog target={dialog.target} onClose={close} />
  ) : dialog.kind === 'counter' ? (
    <CounterDialog target={dialog.target} onClose={close} />
  ) : dialog.kind === 'cancel' ? (
    <CancelDialog target={dialog.target} onClose={close} />
  ) : (
    <ConfirmDialog target={dialog.target} kind={dialog.kind} onClose={close} />
  );

  return { start, busyId: act.isPending ? (act.variables?.id ?? null) : null, dialogs };
}
