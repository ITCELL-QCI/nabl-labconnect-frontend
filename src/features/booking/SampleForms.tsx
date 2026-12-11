'use client';

import { Controller, useFieldArray, useWatch, type Control, type FieldErrors, type UseFormSetValue } from 'react-hook-form';
import { MAX_REQUEST_FORM_PDFS, MAX_SAMPLES_PER_BOOKING, type CreateBookingBody, type SampleFieldRules } from '@/contract';
import { AccordionItem, Button, Checkbox, Chip, Field, FieldGrid, FormError, Icon, Input, SegmentedControl, Select } from '@/components/ui';
import { FileRow } from '@/features/files/FileRow';
import { UploadedFileList } from '@/features/files/UploadedFiles';
import { RequestFormFields } from '@/features/request-form/RequestFormFields';
import { formatINR, plural } from '@/lib/format';
import { blankSample, needsRequestForm, requestFormMethodOf, sampleErrors, type BookingFormValues, type MaterialOffer } from './forms';

type FormControl = Control<BookingFormValues, unknown, CreateBookingBody>;
type SampleErrors = NonNullable<FieldErrors<BookingFormValues>['samples']>[number];

interface SampleFormsProps {
  control: FormControl;
  setValue: UseFormSetValue<BookingFormValues>;
  offers: readonly MaterialOffer[];
  rules: SampleFieldRules;
  errors: FieldErrors<BookingFormValues>['samples'];
  labName: string;
  disabled: boolean;
  /** Told when a filled PDF starts and ends uploading. */
  onUploading: (uploading: boolean) => void;
  /** The sample open, by index; null when all are closed. */
  open: number | null;
  onOpen: (index: number | null) => void;
  /** "Done": check this sample, close it and open the next one still to fill in. */
  onDone: (index: number) => void;
}

/**
 * The samples of the booking, one accordion item each: name, grade and quantity, the product and
 * its tests, and the lab's request form for that product. "Add a sample" starts a new one on the
 * same product and tests as the last, the common case of several pieces of one material.
 */
export function SampleForms({ control, setValue, offers, rules, errors, labName, disabled, onUploading, open, onOpen, onDone }: SampleFormsProps) {
  const { fields, append, remove } = useFieldArray({ control, name: 'samples', keyName: 'key' });
  const samples = useWatch({ control, name: 'samples' });

  const add = () => {
    const last = samples?.[samples.length - 1];
    const offer = offers.find((candidate) => candidate.key === last?.material);
    append(blankSample(offer, last?.testIds ?? []));
    onOpen(fields.length);
  };

  return (
    <div className="grid gap-[10px]">
      {fields.map((item, index) => {
        const sample = samples?.[index];
        const offer = offers.find((candidate) => candidate.key === sample?.material);
        const failed = Boolean(errors?.[index]);
        const ready = !failed && Object.keys(sampleErrors(sample, offer, rules)).length === 0;
        const sub = offer ? `${offer.name} · ${plural(sample?.testIds.length ?? 0, 'test')}` : 'Choose the product and its tests';
        return (
          <AccordionItem
            key={item.key}
            title={sample?.name.trim() || `Sample ${index + 1}`}
            sub={sub}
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
            <SampleForm
              control={control}
              setValue={setValue}
              index={index}
              offers={offers}
              rules={rules}
              errors={errors?.[index]}
              labName={labName}
              disabled={disabled}
              onUploading={onUploading}
            />
            <div className="mt-[14px] flex flex-wrap gap-2">
              <Button disabled={disabled} onClick={() => onDone(index)}>
                Done
              </Button>
              {fields.length > 1 ? (
                <Button
                  variant="danger"
                  disabled={disabled}
                  onClick={() => {
                    remove(index);
                    onOpen(null);
                  }}
                >
                  Remove sample
                </Button>
              ) : null}
            </div>
          </AccordionItem>
        );
      })}
      <div>
        <Button disabled={disabled || fields.length >= MAX_SAMPLES_PER_BOOKING} onClick={add}>
          + Add a sample
        </Button>
        <span className="ml-3 text-[13px] text-muted">
          {fields.length >= MAX_SAMPLES_PER_BOOKING
            ? `A booking takes up to ${MAX_SAMPLES_PER_BOOKING} samples.`
            : 'Each sample gets its own tests, request form and report.'}
        </span>
      </div>
    </div>
  );
}

function SampleForm({
  control,
  setValue,
  index,
  offers,
  rules,
  errors,
  labName,
  disabled,
  onUploading,
}: {
  control: FormControl;
  setValue: UseFormSetValue<BookingFormValues>;
  index: number;
  offers: readonly MaterialOffer[];
  rules: SampleFieldRules;
  errors: SampleErrors | undefined;
  labName: string;
  disabled: boolean;
  onUploading: (uploading: boolean) => void;
}) {
  const sample = useWatch({ control, name: `samples.${index}` });
  const offer = offers.find((candidate) => candidate.key === sample?.material);
  const method = requestFormMethodOf(offer, sample?.requestForm.method ?? 'form');
  const answerErrors = (errors?.requestForm?.answers ?? {}) as Record<string, { message?: string } | undefined>;
  const label = (key: 'grade' | 'quantity', text: string) => ({ label: text, optional: rules[key] !== 'required' });

  // A new product: its own tests and its own request form, so both start empty.
  const pickProduct = (key: string) => {
    const next = offers.find((candidate) => candidate.key === key);
    setValue(`samples.${index}.material`, key);
    setValue(`samples.${index}.testIds`, []);
    setValue(`samples.${index}.requestForm`, blankSample(next).requestForm);
  };
  const toggleTest = (id: string) => {
    const ids = sample?.testIds ?? [];
    setValue(`samples.${index}.testIds`, ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id], { shouldValidate: Boolean(errors?.testIds) });
  };

  return (
    <div className="grid gap-[14px]">
      <FieldGrid>
        <Field label="Sample name" error={errors?.name?.message}>
          <Controller
            control={control}
            name={`samples.${index}.name`}
            render={({ field }) => <Input placeholder="TMT bars, 16 mm" disabled={disabled} {...field} />}
          />
        </Field>
        <Field {...label('grade', 'Material grade')} error={errors?.grade?.message}>
          <Controller
            control={control}
            name={`samples.${index}.grade`}
            render={({ field }) => <Input placeholder="Fe 550D" disabled={disabled} {...field} />}
          />
        </Field>
        <Field {...label('quantity', 'Quantity')} className="col-span-full" error={errors?.quantity?.message}>
          <Controller
            control={control}
            name={`samples.${index}.quantity`}
            render={({ field }) => (
              <Input placeholder={offer?.tests.find((test) => sample?.testIds.includes(test.id))?.minQty ?? '3 pieces × 600 mm'} disabled={disabled} {...field} />
            )}
          />
        </Field>
        <Field label="Product" hint="All of a sample’s tests are on one product." className="col-span-full">
          <Select value={sample?.material ?? ''} disabled={disabled} onChange={(event) => pickProduct(event.target.value)}>
            <option value="">Choose…</option>
            {offers.map((candidate) => (
              <option key={candidate.key} value={candidate.key}>
                {candidate.name}
              </option>
            ))}
          </Select>
        </Field>
      </FieldGrid>
      {offer ? (
        <fieldset className="m-0 grid gap-2 border-0 p-0">
          <legend className="mb-1 text-[14px] font-medium">Tests</legend>
          {offer.tests.map((test) => (
            <Checkbox key={test.id} checked={sample?.testIds.includes(test.id) ?? false} disabled={disabled} onChange={() => toggleTest(test.id)}>
              <span className="font-medium">{test.parameter}</span>{' '}
              {test.isAccredited ? null : <Chip tone="warn">Non-accredited</Chip>}
              <span className="block text-[13px] text-muted">
                {test.method} · {test.pricePaise === null ? 'price on request' : formatINR(test.pricePaise)} · {plural(test.tatDays, 'day')}
              </span>
            </Checkbox>
          ))}
          <FormError className="mt-0">{errors?.testIds?.message ?? null}</FormError>
        </fieldset>
      ) : null}
      {offer && needsRequestForm(offer) ? (
        <div className="grid gap-[14px] border-t border-line pt-[14px]">
          <h4 className="m-0 text-[15px] font-semibold">Test request form</h4>
          {offer.pdf && offer.formFields ? (
            <Field label="How to send it" hint={`${labName} takes either one.`}>
              <Controller
                control={control}
                name={`samples.${index}.requestForm.method`}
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
              name={`samples.${index}.requestForm.answers`}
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
              <p className="m-0 text-[14px] text-muted">
                {labName} uses its own test request form for {offer.name}. Download it, fill it in for this sample, and upload
                the filled copy (up to {MAX_REQUEST_FORM_PDFS} files).
              </p>
              <FileRow file={offer.pdf} label="The lab’s request form" />
              <Field label="Filled request form" error={errors?.requestForm?.files?.message}>
                <Controller
                  control={control}
                  name={`samples.${index}.requestForm.files`}
                  render={({ field }) => (
                    <UploadedFileList
                      kind="test_request_form"
                      value={field.value}
                      onChange={field.onChange}
                      kinds={['pdf']}
                      maxFiles={MAX_REQUEST_FORM_PDFS}
                      disabled={disabled}
                      onUploading={onUploading}
                    />
                  )}
                />
              </Field>
            </>
          ) : null}
          {/* A message from the API about the answers as a whole. */}
          <FormError className="mt-0">{(errors?.requestForm?.answers as { message?: string } | undefined)?.message ?? null}</FormError>
        </div>
      ) : null}
    </div>
  );
}
