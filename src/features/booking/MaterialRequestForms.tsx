'use client';

import { Controller, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import type { CreateBookingBody } from '@/contract';
import { AccordionItem, Button, Chip, Field, FormError, Icon, SegmentedControl } from '@/components/ui';
import { FileRow } from '@/features/files/FileRow';
import { UploadedFileInput } from '@/features/files/UploadedFiles';
import { RequestFormFields } from '@/features/request-form/RequestFormFields';
import { materialFormErrors, requestFormMethodOf, type BookingFormValues, type MaterialOffer } from './forms';

/** Materials whose request form the lab asks for, by their index in `offers`. */
export function materialsNeedingForm(offers: readonly MaterialOffer[]): number[] {
  return offers.flatMap((offer, i) => (offer.pdf || offer.formFields ? [i] : []));
}

interface MaterialRequestFormsProps {
  control: Control<BookingFormValues, unknown, CreateBookingBody>;
  offers: readonly MaterialOffer[];
  errors: FieldErrors<BookingFormValues>['requestForms'];
  labName: string;
  disabled: boolean;
  /** Told when a filled PDF starts and ends uploading. */
  onUploading: (uploading: boolean) => void;
  /** The material whose form is open, by index; null when all are closed. */
  open: number | null;
  onOpen: (index: number | null) => void;
  /** "Done": check this material's form, close it and open the next one. */
  onDone: (index: number) => void;
}

/**
 * The lab's request form for each material of the chosen tests, one accordion item per material.
 * The buyer fills one, presses Done, and the next one opens; each header says whether it is ready.
 */
export function MaterialRequestForms({
  control,
  offers,
  errors,
  labName,
  disabled,
  onUploading,
  open,
  onOpen,
  onDone,
}: MaterialRequestFormsProps) {
  const values = useWatch({ control, name: 'requestForms' });
  const needed = materialsNeedingForm(offers);

  if (needed.length === 0) {
    return <p className="text-[14px] text-muted">This lab has no request form of its own. The details above are enough.</p>;
  }
  return (
    <div className="grid gap-[10px]">
      <p className="text-[14px] text-muted">
        {needed.length === 1
          ? `${labName} asks for a request form with this booking.`
          : `${labName} asks for a request form for each material. Fill them in one by one.`}
      </p>
      {needed.map((index, position) => {
        const offer = offers[index]!;
        const form = values?.[index];
        const failed = Boolean(errors?.[index]);
        const ready = !failed && Object.keys(materialFormErrors(offer, form)).length === 0;
        const next = needed[position + 1];
        return (
          <AccordionItem
            key={offer.key}
            title={offer.name}
            sub={offer.tests.join(', ')}
            open={open === index}
            onToggle={() => onOpen(open === index ? null : index)}
            aside={
              failed ? (
                <Chip tone="bad">Needs attention</Chip>
              ) : ready ? (
                <Chip tone="good">
                  <Icon name="check" size={14} /> Done
                </Chip>
              ) : (
                <Chip>To fill in</Chip>
              )
            }
          >
            <MaterialForm
              control={control}
              index={index}
              offer={offer}
              errors={errors?.[index]}
              labName={labName}
              disabled={disabled}
              onUploading={onUploading}
            />
            <div className="mt-[14px]">
              <Button disabled={disabled} onClick={() => onDone(index)}>
                {next === undefined ? 'Done' : `Done, next: ${offers[next]!.name}`}
              </Button>
            </div>
          </AccordionItem>
        );
      })}
    </div>
  );
}

function MaterialForm({
  control,
  index,
  offer,
  errors,
  labName,
  disabled,
  onUploading,
}: {
  control: Control<BookingFormValues, unknown, CreateBookingBody>;
  index: number;
  offer: MaterialOffer;
  errors: NonNullable<FieldErrors<BookingFormValues>['requestForms']>[number];
  labName: string;
  disabled: boolean;
  onUploading: (uploading: boolean) => void;
}) {
  const chosen = useWatch({ control, name: `requestForms.${index}.method` });
  const method = requestFormMethodOf(offer, chosen ?? 'form');
  const answerErrors = (errors?.answers ?? {}) as Record<string, { message?: string } | undefined>;
  return (
    <div className="grid gap-[14px]">
      {offer.pdf && offer.formFields ? (
        <Field label="Test request form" hint={`${labName} takes either one.`}>
          <Controller
            control={control}
            name={`requestForms.${index}.method`}
            render={({ field }) => (
              <SegmentedControl
                options={[
                  { value: 'form', label: 'Fill in online' },
                  { value: 'pdf', label: 'Upload filled PDF' },
                ]}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </Field>
      ) : null}
      {method === 'form' && offer.formFields ? (
        <Controller
          control={control}
          name={`requestForms.${index}.answers`}
          render={({ field }) => (
            <RequestFormFields
              fields={offer.formFields!}
              value={field.value}
              onChange={field.onChange}
              errors={Object.fromEntries(Object.entries(answerErrors).map(([id, e]) => [id, e?.message]))}
              disabled={disabled}
            />
          )}
        />
      ) : null}
      {method === 'pdf' && offer.pdf ? (
        <>
          <p className="text-[14px] text-muted">
            {labName} uses its own test request form for {offer.name}. Download it, fill it in, and upload the filled copy.
          </p>
          <FileRow file={offer.pdf} label="The lab’s request form" />
          <Field label="Filled request form" error={errors?.file?.message}>
            <Controller
              control={control}
              name={`requestForms.${index}.file`}
              render={({ field }) => (
                <UploadedFileInput
                  kind="test_request_form"
                  value={field.value}
                  onChange={field.onChange}
                  disabled={disabled}
                  onUploading={onUploading}
                />
              )}
            />
          </Field>
        </>
      ) : null}
      {/* A message from the API about the answers as a whole. */}
      <FormError className="mt-0">{(errors?.answers as { message?: string } | undefined)?.message ?? null}</FormError>
    </div>
  );
}
