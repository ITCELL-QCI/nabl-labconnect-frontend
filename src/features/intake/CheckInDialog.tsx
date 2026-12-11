'use client';

import { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { INTAKE_CHECKS, type BookingDetail, type RecordIntakeBody } from '@/contract';
import {
  Banner,
  Button,
  Checkbox,
  ErrorState,
  Field,
  FieldGrid,
  FileListUpload,
  FormError,
  Input,
  Loading,
  Modal,
  Textarea,
  useToast,
} from '@/components/ui';
import { useBooking, useBookingUpdate } from '@/features/booking/hooks';
import { HAZARD_LABEL, sampleTitle } from '@/features/booking/labels';
import { uploadFile } from '@/features/files/hooks';
import { callApi } from '@/lib/api';
import { applyApiErrorWithCodes, errorMessage } from '@/lib/forms';
import { formatINR, plural } from '@/lib/format';
import {
  INTAKE_CHECK_LABEL,
  INTAKE_ERROR_FIELDS,
  deriveIntakeOutcome,
  intakeDefaults,
  intakeFields,
  intakeProblems,
  intakeResolver,
  outcomeCounts,
  photoProblem,
  withPhotos,
  type IntakeFormValues,
} from './forms';

/** The samples a check-in covers: those the lab accepted at review. */
export function samplesToCheckIn(booking: Pick<BookingDetail, 'samples'>): BookingDetail['samples'] {
  return booking.samples.filter((sample) => sample.status === 'accepted');
}

function doneMessage(booking: BookingDetail): string {
  switch (booking.status) {
    case 'IN_TESTING': {
      const ids = booking.samples.map((sample) => sample.labSampleId).filter(Boolean);
      return ids.length ? `Checked in. Lab Sample ID ${ids.join(', ')}` : 'Checked in. Testing can start.';
    }
    case 'DEVIATION_PENDING':
      return 'Checked in. The buyer has been asked to consent to the deviation.';
    default:
      return booking.refund
        ? `Samples rejected. The buyer is refunded ${formatINR(booking.refund.amountPaise)}.`
        : 'Samples rejected.';
  }
}

/**
 * The prototype's check-in form, one block per sample: five checks, the lab's own sample ID and a
 * note, plus the booking ID from a slip and photos for the whole delivery. Each sample's outcome
 * follows from its answers; a rejected sample is refunded in full.
 */
export function CheckInDialog({ booking, onClose }: { booking: BookingDetail; onClose: () => void }) {
  const { toast } = useToast();
  const samples = samplesToCheckIn(booking);
  const [formError, setFormError] = useState<string | null>(null);
  const record = useBookingUpdate(async (input: { id: string; body: RecordIntakeBody; photos: readonly File[] }) => {
    const ids: string[] = [];
    for (const photo of input.photos) ids.push((await uploadFile('intake_photo', photo)).id);
    return callApi('bookingIntakeRecord', { params: { id: input.id }, body: withPhotos(input.body, ids) });
  });
  const {
    register,
    handleSubmit,
    setError,
    control,
    getValues,
    formState: { errors },
  } = useForm<IntakeFormValues, unknown, RecordIntakeBody>({
    defaultValues: intakeDefaults(samples.map((sample) => sample.id)),
    resolver: intakeResolver,
  });
  const live = useWatch({ control, name: 'samples' });
  const outcomes = live.map((sample) => deriveIntakeOutcome(sample));
  const counts = outcomeCounts(outcomes);
  const allRejected = counts.rejected === outcomes.length;
  const refundPaise = samples.reduce((sum, sample, index) => (outcomes[index] === 'rejected' ? sum + sample.totalPaise : sum), 0);

  const submit = handleSubmit((body) => {
    setFormError(null);
    const photos = getValues('photos');
    const missingPhoto = photoProblem(
      body.samples.map((sample) => sample.outcome),
      photos.length,
    );
    if (missingPhoto) {
      setError('photos', { type: 'required', message: missingPhoto });
      return;
    }
    record.mutate(
      { id: booking.id, body, photos },
      {
        onSuccess: (updated) => {
          toast(doneMessage(updated));
          onClose();
        },
        onError: (error) =>
          setFormError(applyApiErrorWithCodes(error, setError, intakeFields(samples.length), INTAKE_ERROR_FIELDS)),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Check in ${booking.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={record.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant={allRejected ? 'danger' : 'primary'} disabled={record.isPending}>
            {record.isPending
              ? 'Saving…'
              : allRejected
                ? 'Reject and refund buyer'
                : counts.deviation
                  ? 'Check in and ask the buyer'
                  : 'Check in'}
          </Button>
        </>
      }
    >
      <Banner tone="info">
        Booking says: <b>{plural(samples.length, 'sample')}</b> from {booking.buyer.orgName}
        {booking.hazardClass !== 'none' ? `, hazard ${HAZARD_LABEL[booking.hazardClass].toLowerCase()}` : ''}.
      </Banner>
      <FieldGrid>
        <Field label="Booking ID on the slip" className="col-span-full" error={errors.confirmedCode?.message}>
          <Input placeholder={booking.code} autoComplete="off" {...register('confirmedCode')} />
        </Field>
      </FieldGrid>

      {samples.map((sample, index) => {
        const values = live[index];
        const outcome = outcomes[index] ?? 'accepted';
        const problems = values ? intakeProblems(values) : [];
        const sampleErrors = errors.samples?.[index];
        return (
          <section key={sample.id} className="mt-4 rounded-[10px] border border-line p-[14px]">
            <h3 className="text-[15px] font-semibold">
              {sample.sampleRef} · {sampleTitle(sample)}
            </h3>
            {sample.quantity ? <p className="text-[13px] text-muted">Quantity: {sample.quantity}</p> : null}
            <div className="mt-3 grid gap-2">
              {INTAKE_CHECKS.map((check) => (
                <div key={check}>
                  <Checkbox {...register(`samples.${index}.checklist.${check}`)}>
                    {INTAKE_CHECK_LABEL[check]}
                  </Checkbox>
                  {sampleErrors?.checklist?.[check]?.message ? (
                    <p role="alert" className="mt-1 text-[13px] text-bad">
                      {sampleErrors.checklist[check]?.message}
                    </p>
                  ) : null}
                </div>
              ))}
              <Checkbox {...register(`samples.${index}.reject`)}>Reject this sample (it is not tested)</Checkbox>
            </div>
            <FieldGrid className="mt-3">
              {outcome === 'rejected' ? null : (
                <Field
                  label="Lab Sample ID"
                  optional
                  hint="Your own ID. We make one if you leave it empty."
                  error={sampleErrors?.labSampleId?.message}
                >
                  <Input autoComplete="off" {...register(`samples.${index}.labSampleId`)} />
                </Field>
              )}
              <Field
                label="Note"
                optional={outcome !== 'rejected' || problems.length > 0}
                hint={
                  outcome === 'rejected'
                    ? 'Say why the sample cannot be tested.'
                    : problems.length
                      ? 'What you found is written into the note for you.'
                      : undefined
                }
                className={outcome === 'rejected' ? 'col-span-full' : undefined}
                error={sampleErrors?.note?.message}
              >
                <Input {...register(`samples.${index}.note`)} />
              </Field>
            </FieldGrid>
            {outcome === 'deviation' ? (
              <p className="mt-2 text-[13px] text-warn">Deviation: {problems.join('; ')}. The buyer agrees to testing or declines.</p>
            ) : outcome === 'rejected' ? (
              <p className="mt-2 text-[13px] text-bad">Rejected. The buyer gets {formatINR(sample.totalPaise)} back for it.</p>
            ) : null}
          </section>
        );
      })}

      <FieldGrid className="mt-4">
        <Field label="Intake photos" className="col-span-full" error={errors.photos?.message}>
          <Controller
            control={control}
            name="photos"
            render={({ field }) => (
              <FileListUpload kinds={['image']} value={field.value} onChange={field.onChange} disabled={record.isPending} />
            )}
          />
        </Field>
        <Field label="Note for the whole delivery" optional className="col-span-full" error={errors.note?.message}>
          <Textarea {...register('note')} />
        </Field>
      </FieldGrid>
      {allRejected ? (
        <Banner tone="bad" className="mt-4">
          <b>Every sample is rejected.</b> Nothing is tested and the buyer gets a full refund of {formatINR(refundPaise)}.
        </Banner>
      ) : counts.deviation ? (
        <Banner tone="warn" className="mt-4">
          <b>On hold for the buyer’s consent.</b> {plural(counts.deviation, 'sample')} with a deviation. The buyer agrees to
          testing or declines for a refund.
          {counts.rejected ? ` ${plural(counts.rejected, 'rejected sample')} refunded in full (${formatINR(refundPaise)}).` : ''}
        </Banner>
      ) : (
        <p className="mt-4 text-[13px] text-muted">
          {counts.rejected
            ? `${plural(counts.accepted, 'sample')} ${counts.accepted === 1 ? 'goes' : 'go'} to testing. ${plural(counts.rejected, 'rejected sample')} refunded in full (${formatINR(refundPaise)}).`
            : 'All checks passed: the samples go to testing and get their Lab Sample IDs.'}
        </p>
      )}
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The check-in started from a list row: loads the booking first. */
export function CheckInByIdDialog({ bookingId, onClose }: { bookingId: string; onClose: () => void }) {
  const booking = useBooking(bookingId, { pollMs: false });
  if (booking.data) return <CheckInDialog booking={booking.data} onClose={onClose} />;
  return (
    <Modal open onClose={onClose} title="Check in">
      {booking.isError ? (
        <ErrorState title="Could not load this booking" onRetry={() => booking.refetch()}>
          {errorMessage(booking.error)}
        </ErrorState>
      ) : (
        <Loading />
      )}
    </Modal>
  );
}
