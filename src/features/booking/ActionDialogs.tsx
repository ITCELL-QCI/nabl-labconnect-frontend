'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Controller, useForm, useWatch, type Path } from 'react-hook-form';
import { REJECT_REASONS, type AcceptBookingBody, type BookingDetail } from '@/contract';
import {
  Banner,
  Button,
  ErrorState,
  Field,
  FieldGrid,
  FormError,
  Input,
  KeyValue,
  Loading,
  Modal,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
} from '@/components/ui';
import { alternativesHref } from '@/features/search/url';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatDateTime, formatINR, plural } from '@/lib/format';
import { acceptDefaults, acceptPreview, acceptResolver, sampleLines, type AcceptFormValues } from './accept';
import { REJECT_DEFAULTS, cancelResolver, rejectResolver } from './forms';
import { useBooking, useBookingAction } from './hooks';
import { REJECT_REASON_LABEL, sampleTitle } from './labels';

/** The inputs an API validation message can land on, for `count` samples. */
function acceptFields(count: number): Path<AcceptFormValues>[] {
  return Array.from({ length: count }, (_, index) => [`samples.${index}.reason`, `samples.${index}.note`] as const).flat();
}
import type { WiredAction } from './next-action';

/** The few facts about a booking the action dialogs need. Both the list row and the detail provide them. */
export interface ActionTarget {
  id: string;
  code: string;
  requestedDate: string;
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

function AcceptForm({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const act = useBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm<AcceptFormValues, unknown, AcceptBookingBody>({ resolver: acceptResolver, defaultValues: acceptDefaults(booking) });
  const live = useWatch({ control }) as AcceptFormValues;
  const decided: AcceptFormValues = { samples: live.samples ?? [] };
  const preview = acceptPreview(booking, decided);
  const noneAccepted = preview.acceptedCount === 0;

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'accept', id: booking.id, body },
      {
        onSuccess: (accepted) => {
          toast(
            accepted.deadlines.payBy
              ? `Accepted. The buyer pays by ${formatDateTime(accepted.deadlines.payBy)}.`
              : 'Accepted. The buyer has been asked to pay.',
          );
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, acceptFields(booking.samples.length))),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Accept request ${booking.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={act.isPending || noneAccepted}>
            {act.isPending
              ? 'Accepting…'
              : preview.acceptedCount === booking.samples.length
                ? 'Accept request'
                : `Accept ${plural(preview.acceptedCount, 'sample')}`}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px] text-muted">
        Accept or reject each sample. A rejected sample drops out of the price. Type the price of each “price on request”
        test of an accepted sample.
      </p>
      {booking.samples.map((sample, index) => {
        const values = decided.samples[index];
        const rejecting = values?.decision === 'reject';
        const lines = sampleLines(booking.lines, sample.id);
        const priceIndex = new Map((values?.prices ?? []).map((price, i) => [price.lineId, i]));
        const sampleErrors = errors.samples?.[index];
        return (
          <section key={sample.id} className="mb-3 rounded-[10px] border border-line p-[14px]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[15px] font-semibold">
                {sample.sampleRef} · {sampleTitle(sample)}
              </h3>
              <Controller
                control={control}
                name={`samples.${index}.decision`}
                render={({ field }) => (
                  <SegmentedControl
                    name={field.name}
                    value={field.value}
                    onChange={field.onChange}
                    options={[
                      { value: 'accept', label: 'Accept' },
                      { value: 'reject', label: 'Reject' },
                    ]}
                  />
                )}
              />
            </div>
            {sample.quantity ? <p className="text-[13px] text-muted">Quantity: {sample.quantity}</p> : null}
            <div className="mt-2 grid gap-1 text-[14px]">
              {lines.map((line) => {
                const at = priceIndex.get(line.id);
                return (
                  <div key={line.id} className="flex items-center justify-between gap-3 border-t border-dashed border-line pt-[6px]">
                    <span className="min-w-0">
                      {line.parameter} <span className="text-[13px] text-muted">· {line.method}</span>
                    </span>
                    {line.unitPricePaise !== null ? (
                      <span className="text-[13px] whitespace-nowrap">{formatINR(line.unitPricePaise)}</span>
                    ) : at === undefined || rejecting ? (
                      <span className="text-[13px] text-muted">Price on request</span>
                    ) : (
                      <Field
                        label="Price (₹)"
                        className="w-[140px]"
                        error={sampleErrors?.prices?.[at]?.unitPricePaise ? 'Type the price' : undefined}
                      >
                        <Input inputMode="decimal" placeholder="0" {...register(`samples.${index}.prices.${at}.unitPricePaise`)} />
                      </Field>
                    )}
                  </div>
                );
              })}
            </div>
            {rejecting ? (
              <FieldGrid className="mt-3">
                <Field label="Reason" error={sampleErrors?.reason?.message}>
                  <Select {...register(`samples.${index}.reason`)}>
                    <option value="">Choose a reason</option>
                    {REJECT_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {REJECT_REASON_LABEL[reason]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Note to buyer" optional={values?.reason !== 'other'} error={sampleErrors?.note?.message}>
                  <Input {...register(`samples.${index}.note`)} />
                </Field>
              </FieldGrid>
            ) : null}
          </section>
        );
      })}
      {noneAccepted ? (
        <Banner tone="warn">Accept at least one sample. To turn the whole request down, use Reject request.</Banner>
      ) : (
        <KeyValue
          layout="amounts"
          className="mt-2"
          items={[
            { label: `Tests, ${plural(preview.acceptedCount, 'sample')}`, value: formatINR(preview.testsPaise) },
            { label: 'Buyer pays, with GST and fee', value: formatINR(preview.totalPaise), strong: true },
            preview.labNetPaise !== undefined ? { label: 'Your payout', value: formatINR(preview.labNetPaise) } : null,
          ]}
        />
      )}
      {preview.missingPrice && !noneAccepted ? (
        <p className="mt-2 text-[13px] text-warn">A “price on request” test has no price yet; it counts as ₹0 above.</p>
      ) : null}
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The lab's decision on a request, sample by sample. Loads the booking (the list row lacks the line ids). */
function AcceptDialog({ target, onClose }: DialogProps) {
  const booking = useBooking(target.id, { pollMs: false });
  if (booking.data) return <AcceptForm booking={booking.data} onClose={onClose} />;
  return (
    <Modal open onClose={onClose} title={`Accept request ${target.code}`}>
      {booking.isError ? (
        <ErrorState title="Could not load this request" onRetry={() => booking.refetch()}>
          {errorMessage(booking.error)}
        </ErrorState>
      ) : (
        <Loading />
      )}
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
        Nothing has been paid for {target.code}, so nothing is charged. The lab is told.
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

type DialogKind = 'accept' | 'reject' | 'cancel' | 'withdraw' | 'decline_counter';

/**
 * Runs the shared booking actions from any screen. `start` either acts at once (accept an
 * old counter, see other labs) or opens the dialog for it; render `dialogs` once.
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
  ) : dialog.kind === 'accept' ? (
    <AcceptDialog target={dialog.target} onClose={close} />
  ) : dialog.kind === 'cancel' ? (
    <CancelDialog target={dialog.target} onClose={close} />
  ) : (
    <ConfirmDialog target={dialog.target} kind={dialog.kind} onClose={close} />
  );

  return { start, busyId: act.isPending ? (act.variables?.id ?? null) : null, dialogs };
}
