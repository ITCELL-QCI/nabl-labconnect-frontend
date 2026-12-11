'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useController, useForm, useWatch } from 'react-hook-form';
import type { BookingDetail, Dispatch, RecordDispatchBody, UpdateDispatchBody } from '@/contract';
import { SampleSlip, SampleSlipSheet } from '@/components/booking';
import {
  Banner,
  Button,
  ErrorState,
  Field,
  FieldGrid,
  FormError,
  Icon,
  Input,
  Loading,
  Modal,
  PrintRoot,
  SegmentedControl,
  printPage,
  useToast,
} from '@/components/ui';
import { useBookingUpdate } from '@/features/booking/hooks';
import { DISPATCH_MODE_CHOICE, samplesText } from '@/features/booking/labels';
import { callApi } from '@/lib/api';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatDate, todayInKolkata } from '@/lib/format';
import {
  DISPATCH_FIELDS,
  UPDATE_DISPATCH_FIELDS,
  dispatchDefaults,
  dispatchResolver,
  updateDispatchDefaults,
  updateDispatchResolver,
} from './forms';
import { packingInstructions, slipProps } from './slips';

export const dispatchKeys = {
  slips: (bookingId: string) => ['bookings', 'slips', bookingId] as const,
};

/* ---------- sample slips ---------- */

function SlipsContent({ data }: { data: NonNullable<ReturnType<typeof useSlips>['data']> }) {
  return (
    <>
      <SampleSlipSheet>
        {slipProps(data).map((slip) => (
          <SampleSlip key={slip.sampleRef} {...slip} />
        ))}
      </SampleSlipSheet>
      <h3 className="mt-4 mb-2">Packing instructions</h3>
      <ol className="list-decimal space-y-1 pl-5 text-[14px]">
        {packingInstructions(data).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ol>
    </>
  );
}

function useSlips(bookingId: string) {
  return useQuery({
    queryKey: dispatchKeys.slips(bookingId),
    queryFn: () => callApi('bookingSlips', { params: { id: bookingId } }),
  });
}

/** The printable sample slips, one per sample, with packing instructions. Printing shows only these. */
export function SlipsDialog({ booking, onClose }: { booking: Pick<BookingDetail, 'id' | 'code'>; onClose: () => void }) {
  const { toast } = useToast();
  const slips = useSlips(booking.id);
  return (
    <Modal
      open
      onClose={onClose}
      title={`Sample slips · ${booking.code}`}
      footer={
        <>
          <Button
            disabled={!slips.data}
            onClick={() => printPage(() => toast('Printing is not available here. Use your browser’s print menu.', { tone: 'bad' }))}
          >
            <Icon name="print" size={16} /> Print
          </Button>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <p className="mb-3 text-[13px] text-muted">
        Print and attach one slip to each container. If you can’t print, write the sample reference and the sample name
        clearly on the container.
      </p>
      {slips.isPending ? (
        <Loading />
      ) : slips.isError ? (
        <ErrorState title="Could not load the slips" onRetry={() => slips.refetch()}>
          {errorMessage(slips.error)}
        </ErrorState>
      ) : (
        <>
          <SlipsContent data={slips.data} />
          <PrintRoot>
            <div className="p-4">
              <SlipsContent data={slips.data} />
            </div>
          </PrintRoot>
        </>
      )}
    </Modal>
  );
}

/* ---------- record dispatch ---------- */

/** The samples to send: the accepted ones, or all of them before the lab decided. */
function sentSamples(samples: BookingDetail['samples']): string {
  const accepted = samples.filter((sample) => sample.status === 'accepted');
  const names = (accepted.length ? accepted : samples).map((sample) => sample.name);
  return names.length === 1 ? `the sample (${names[0]})` : `the ${names.length} samples (${samplesText(names)})`;
}

type DispatchTarget = Pick<BookingDetail, 'id' | 'code' | 'samples' | 'dispatchMode' | 'requestedDate'>;

/** "Record dispatch": how the samples are sent, and when they are expected. */
export function RecordDispatchDialog({ booking, onClose }: { booking: DispatchTarget; onClose: () => void }) {
  const { toast } = useToast();
  const today = todayInKolkata();
  const [formError, setFormError] = useState<string | null>(null);
  const record = useBookingUpdate((input: { id: string; body: RecordDispatchBody }) =>
    callApi('bookingDispatchRecord', { params: { id: input.id }, body: input.body }),
  );
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors },
  } = useForm({ resolver: dispatchResolver, defaultValues: dispatchDefaults(booking, today) });
  const mode = useController({ control, name: 'mode' });
  const courier = useWatch({ control, name: 'mode' }) === 'courier';

  const submit = handleSubmit((body) => {
    setFormError(null);
    record.mutate(
      { id: booking.id, body },
      {
        onSuccess: () => {
          toast('Dispatch recorded. The lab can see it.');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, DISPATCH_FIELDS)),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title="Record dispatch"
      footer={
        <>
          <Button onClick={onClose} disabled={record.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={record.isPending}>
            {record.isPending ? 'Recording…' : 'Confirm dispatch'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[13px] text-muted">
        Send {sentSamples(booking.samples)} together, each with its slip.
      </p>
      <FieldGrid>
        <Field label="How are you sending it?" className="col-span-full" error={errors.mode?.message}>
          <SegmentedControl
            name="mode"
            value={mode.field.value}
            onChange={mode.field.onChange}
            options={[
              { value: 'courier', label: DISPATCH_MODE_CHOICE.courier },
              { value: 'in_person', label: DISPATCH_MODE_CHOICE.in_person },
            ]}
          />
        </Field>
        {courier ? (
          <>
            <Field label="Courier name" error={errors.courierName?.message}>
              <Input placeholder="Blue Dart" {...register('courierName')} />
            </Field>
            <Field label="AWB or docket number" error={errors.awbNo?.message}>
              <Input placeholder="81234567890" autoComplete="off" {...register('awbNo')} />
            </Field>
          </>
        ) : null}
        <Field label={courier ? 'Expected at lab' : 'Drop-off date'} error={errors.expectedArrival?.message}>
          <Input type="date" min={today} {...register('expectedArrival')} />
        </Field>
      </FieldGrid>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/* ---------- update dispatch ---------- */

/** Correct the courier name, the AWB or the expected arrival. Nothing else can change after dispatch. */
export function UpdateDispatchDialog({
  booking,
  onClose,
}: {
  booking: Pick<BookingDetail, 'id' | 'code'> & { dispatch: Dispatch };
  onClose: () => void;
}) {
  const { toast } = useToast();
  const current = booking.dispatch;
  const courier = current.mode === 'courier';
  const [formError, setFormError] = useState<string | null>(null);
  const update = useBookingUpdate((input: { id: string; body: UpdateDispatchBody }) =>
    callApi('bookingDispatchUpdate', { params: { id: input.id }, body: input.body }),
  );
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: updateDispatchResolver(current), defaultValues: updateDispatchDefaults(current) });

  const submit = handleSubmit((body) => {
    setFormError(null);
    update.mutate(
      { id: booking.id, body },
      {
        onSuccess: () => {
          toast('Dispatch details updated. The lab can see them.');
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, UPDATE_DISPATCH_FIELDS)),
      },
    );
  });

  const rootMessage = (errors as { ''?: { message?: string } })['']?.message;

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title="Update dispatch details"
      footer={
        <>
          <Button onClick={onClose} disabled={update.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={update.isPending}>
            {update.isPending ? 'Saving…' : 'Save changes'}
          </Button>
        </>
      }
    >
      <Banner tone="info">
        Only the {courier ? 'courier name, AWB and expected arrival' : 'drop-off date'} can change after dispatch.
      </Banner>
      <FieldGrid>
        {courier ? (
          <>
            <Field label="Courier name" error={errors.courierName?.message}>
              <Input {...register('courierName')} />
            </Field>
            <Field label="AWB or docket number" error={errors.awbNo?.message}>
              <Input autoComplete="off" {...register('awbNo')} />
            </Field>
          </>
        ) : null}
        <Field
          label={courier ? 'Expected at lab' : 'Drop-off date'}
          hint={`Now: ${formatDate(current.expectedArrival)}`}
          error={errors.expectedArrival?.message}
        >
          <Input type="date" min={todayInKolkata()} {...register('expectedArrival')} />
        </Field>
      </FieldGrid>
      <FormError>{rootMessage ? 'Change at least one detail, or close.' : formError}</FormError>
    </Modal>
  );
}
