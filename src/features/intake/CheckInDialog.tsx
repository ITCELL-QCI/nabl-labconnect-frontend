'use client';

import { useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { INTAKE_CHECKS, type BookingDetail, type HazardClass, type RecordIntakeBody } from '@/contract';
import { Banner, Button, Checkbox, Field, FieldGrid, FileListUpload, FormError, Input, Modal, Textarea, useToast } from '@/components/ui';
import { useBookingUpdate } from '@/features/booking/hooks';
import { HAZARD_LABEL } from '@/features/booking/labels';
import { intakeRejectionPreview, refundSentence } from '@/features/booking/refund';
import { useRefundRates } from '@/features/booking/rates';
import { uploadFile } from '@/features/files/hooks';
import { callApi } from '@/lib/api';
import { applyApiErrorWithCodes } from '@/lib/forms';
import { formatINR } from '@/lib/format';
import {
  INTAKE_CHECK_LABEL,
  INTAKE_DEFAULTS,
  INTAKE_ERROR_FIELDS,
  INTAKE_FIELDS,
  deriveIntakeOutcome,
  intakeProblems,
  intakeResolver,
  photoProblem,
  withPhotos,
  type IntakeFormValues,
} from './forms';

/** What the check-in needs to know about the booking; the list row and the detail both have it. */
export interface CheckInTarget {
  id: string;
  code: string;
  itemName: string;
  batchNo: string;
  sampleCount: number;
  hazardClass: HazardClass;
  totalPaise: number;
}

export function checkInTarget(booking: BookingDetail): CheckInTarget {
  return { ...booking, totalPaise: booking.price.totalPaise };
}

function doneMessage(booking: BookingDetail): string {
  switch (booking.status) {
    case 'IN_TESTING': {
      const ids = booking.samples.map((sample) => sample.labSampleId).filter(Boolean);
      return ids.length ? `Checked in. Lab Sample ID ${ids.join(', ')}` : 'Checked in. Testing can start.';
    }
    case 'DEVIATION_PENDING':
      return 'Intake on hold. The buyer has been asked to consent.';
    default:
      return booking.refund
        ? `Sample rejected. The buyer is refunded ${formatINR(booking.refund.amountPaise)}.`
        : 'Sample rejected.';
  }
}

/**
 * The prototype's check-in form: what the slip says, how many containers came, five checks,
 * photos and a note. The outcome follows from the answers; "Reject sample" asks to confirm and
 * shows the refund first.
 */
export function CheckInDialog({ target, onClose }: { target: CheckInTarget; onClose: () => void }) {
  const { toast } = useToast();
  const rates = useRefundRates();
  const [formError, setFormError] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState(false);
  const rejectRef = useRef(false);
  const topRef = useRef<HTMLDivElement>(null);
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
    defaultValues: INTAKE_DEFAULTS,
    resolver: (values, context, options) =>
      intakeResolver({ sampleCount: target.sampleCount, reject: rejectRef.current })(values, context, options),
  });
  const watched = useWatch({ control, name: ['checklist', 'receivedCount'] });
  const live = { checklist: watched[0], receivedCount: watched[1] };
  const problems = intakeProblems(live, target.sampleCount);
  const outcome = deriveIntakeOutcome(live, target.sampleCount, rejecting);

  const submit = (reject: boolean) => {
    rejectRef.current = reject;
    setFormError(null);
    void handleSubmit((body) => {
      const photos = getValues('photos');
      const missingPhoto = photoProblem(body.outcome, photos.length);
      if (missingPhoto) {
        setError('photos', { type: 'required', message: missingPhoto });
        return;
      }
      record.mutate(
        { id: target.id, body, photos },
        {
          onSuccess: (booking) => {
            toast(doneMessage(booking));
            onClose();
          },
          onError: (error) =>
            setFormError(applyApiErrorWithCodes(error, setError, INTAKE_FIELDS, INTAKE_ERROR_FIELDS)),
        },
      );
    })();
  };

  const refund = intakeRejectionPreview({ price: { totalPaise: target.totalPaise } }, rates);

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        submit(rejecting);
      }}
      title={`Check in ${target.code}`}
      footer={
        rejecting ? (
          <>
            <Button onClick={() => setRejecting(false)} disabled={record.isPending}>
              Back
            </Button>
            <Button type="submit" variant="danger" disabled={record.isPending}>
              {record.isPending ? 'Rejecting…' : 'Reject and refund buyer'}
            </Button>
          </>
        ) : (
          <>
            <Button
              variant="danger"
              onClick={() => {
                setRejecting(true);
                requestAnimationFrame(() => topRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
              }}
              disabled={record.isPending}
            >
              Reject sample
            </Button>
            <Button type="submit" variant="primary" disabled={record.isPending}>
              {record.isPending ? 'Saving…' : outcome === 'deviation' ? 'Check in and ask the buyer' : 'Check in'}
            </Button>
          </>
        )
      }
    >
      <div ref={topRef} />
      {rejecting ? (
        <Banner tone="bad">
          <b>Reject this sample?</b> It will not be tested. {refundSentence(refund, 'lab')} Say why in the intake note.
        </Banner>
      ) : null}
      <Banner tone="info">
        Booking says:{' '}
        <b>
          {target.sampleCount} × {target.itemName}
        </b>
        , batch <b>{target.batchNo}</b>
        {target.hazardClass !== 'none' ? `, hazard ${HAZARD_LABEL[target.hazardClass].toLowerCase()}` : ''}.
      </Banner>
      <FieldGrid>
        <Field label="Booking ID on the slip" error={errors.confirmedCode?.message}>
          <Input placeholder={target.code} autoComplete="off" {...register('confirmedCode')} />
        </Field>
        <Field label="Batch on the slip or container" error={errors.confirmedBatchNo?.message}>
          <Input placeholder={target.batchNo} autoComplete="off" {...register('confirmedBatchNo')} />
        </Field>
        <Field label="Containers received" error={errors.receivedCount?.message}>
          <Input type="number" inputMode="numeric" min={0} placeholder={String(target.sampleCount)} {...register('receivedCount')} />
        </Field>
        <div className="col-span-full grid gap-2">
          {INTAKE_CHECKS.map((check) => (
            <div key={check}>
              <Checkbox {...register(`checklist.${check}`)}>{INTAKE_CHECK_LABEL[check]}</Checkbox>
              {errors.checklist?.[check]?.message ? (
                <p role="alert" className="mt-1 text-[13px] text-bad">
                  {errors.checklist[check]?.message}
                </p>
              ) : null}
            </div>
          ))}
        </div>
        <Field label="Intake photos" className="col-span-full" error={errors.photos?.message}>
          <Controller
            control={control}
            name="photos"
            render={({ field }) => (
              <FileListUpload kinds={['image']} value={field.value} onChange={field.onChange} disabled={record.isPending} />
            )}
          />
        </Field>
        <Field
          label="Intake note"
          optional={problems.length > 0 || outcome === 'accepted'}
          hint={
            problems.length
              ? 'What you found is written into the note for you. Add anything the buyer should know.'
              : outcome === 'rejected'
                ? 'Say why the sample cannot be tested.'
                : 'Needed if anything is off.'
          }
          className="col-span-full"
          error={errors.note?.message}
        >
          <Textarea {...register('note')} />
        </Field>
      </FieldGrid>
      {rejecting ? null : problems.length ? (
        <Banner tone="warn" className="mt-4">
          <b>On hold for the buyer’s consent.</b> Found: {problems.join('; ')}. The buyer agrees to testing or declines for a
          refund.
        </Banner>
      ) : (
        <p className="mt-4 text-[13px] text-muted">All checks passed: the sample goes to testing and gets its Lab Sample ID.</p>
      )}
      <FormError>{formError}</FormError>
    </Modal>
  );
}
