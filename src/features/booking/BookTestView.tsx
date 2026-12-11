'use client';

import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm, useWatch, type Path } from 'react-hook-form';
import {
  DISPATCH_MODES,
  HAZARD_CLASSES,
  MAX_SAMPLES_PER_BOOKING,
  type Draft,
  type LabDetail,
  type PublicTest,
  type SlotHold,
} from '@/contract';
import {
  Banner,
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  Field,
  FieldGrid,
  FormError,
  Icon,
  Input,
  KeyValue,
  Loading,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  SegmentedControl,
  Select,
  Textarea,
  TwoColumn,
  useToast,
} from '@/components/ui';
import { DraftStatus, RestoredDraftBanner } from '@/features/drafts/DraftNotices';
import { useAutoSave, useDiscardDraft, useDraft, useForgetDraft } from '@/features/drafts/hooks';
import { discardUpload, UploadedFileList } from '@/features/files/UploadedFiles';
import { useLabDetail, useLabSlotAvailability } from '@/features/search/hooks';
import { labHref, parseTestIds, selectedTests } from '@/features/search/lab';
import { isApiError } from '@/lib/api';
import { applyApiError, errorMessage } from '@/lib/forms';
import { addDays, formatBps, formatCountdown, formatDate, formatINR, plural, todayInKolkata } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { estimateBooking } from './estimate';
import { useFeeRates } from './rates';
import {
  BOOKING_FIELDS,
  bookingDefaults,
  bookingResolver,
  draftFileIds,
  materialFormErrors,
  materialOffers,
  requestFormFieldPaths,
  restoreBookingDraft,
  toBookingDraftData,
  type BookingFormValues,
} from './forms';
import { MaterialRequestForms, materialsNeedingForm } from './MaterialRequestForms';
import { useCreateBooking, useDuplicateBatch, useSlotHold, useUsableFiles } from './hooks';
import { DISPATCH_MODE_CHOICE, HAZARD_LABEL, slotText } from './labels';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The remaining time of a slot hold, ticking every second. */
function HoldCountdown({ hold }: { hold: SlotHold }) {
  const now = useNow(1000);
  return (
    <Banner tone="good" flush className="col-span-full">
      <b>Slot held for you.</b> Send the request within <b>{formatCountdown(hold.expiresAt, now)}</b> to keep it.
    </Banner>
  );
}

function EstimatePanel({ lines, sampleCount, children }: {
  lines: readonly PublicTest[];
  sampleCount: string;
  children: React.ReactNode;
}) {
  const live = useFeeRates();
  const estimate = estimateBooking(
    lines.map((line) => line.pricePaise),
    sampleCount,
    live.live ? live.rates : undefined,
  );
  const { amounts, rates } = estimate;
  return (
    <Panel className="sticky top-[calc(74px+env(safe-area-inset-top,0px))] max-[980px]:static">
      <PanelHeader>
        <h2>Estimate</h2>
      </PanelHeader>
      <PanelBody>
        {lines.map((line) => (
          <div key={line.id} className="mb-[6px] flex justify-between gap-3 text-[13px]">
            <span className="min-w-0">
              {line.parameter}
              {line.isAccredited ? null : <span className="text-warn"> · non-accredited</span>}
            </span>
            <span className="whitespace-nowrap">{line.pricePaise === null ? 'On request' : formatINR(line.pricePaise)}</span>
          </div>
        ))}
        <div className="mt-[10px] border-t border-line pt-[10px]" aria-live="polite">
          <KeyValue
            layout="amounts"
            className="my-0"
            items={[
              { label: `Tests × ${plural(estimate.sampleCount, 'sample')}`, value: formatINR(amounts.testsPaise) },
              { label: `GST on tests (${formatBps(rates.gstRateBps)})`, value: formatINR(amounts.gstPaise) },
              {
                label: `Platform fee (${formatBps(rates.platformFeeRateBps)}) + GST`,
                value: formatINR(amounts.platformFeePaise + amounts.platformFeeGstPaise),
              },
              { label: 'Total', value: formatINR(amounts.totalPaise), strong: true },
            ]}
          />
        </div>
        {estimate.unpricedCount ? (
          <p className="mt-[10px] text-[13px] text-warn">
            {estimate.unpricedCount === 1 ? 'One test is' : `${estimate.unpricedCount} tests are`} “price on request” and not in
            this total. The lab sets the price in its reply and you decide then.
          </p>
        ) : null}
        {children}
        <p className="mt-[10px] text-[13px] text-muted">
          No payment now. The lab can accept, decline or propose a new date, price or quantity. Tax and fee are shown at the
          platform’s current rates; the exact amounts are fixed when the request is sent.
        </p>
      </PanelBody>
    </Panel>
  );
}

/**
 * Loads the buyer's auto-saved draft for this lab first, so the form opens already filled in, and
 * checks that the files it uploaded can still be used.
 */
function BookingFormWithDraft({ lab, lines }: { lab: LabDetail; lines: readonly PublicTest[] }) {
  const draft = useDraft('booking_request', lab.id);
  const fileIds = useMemo(() => draftFileIds(draft.data?.data), [draft.data]);
  const files = useUsableFiles(fileIds, !draft.isPending && fileIds.length > 0);
  // Without the draft (still loading, or the API failed) the form waits, then opens empty.
  if (draft.isPending || files.pending) return <Loading />;
  return <BookingForm lab={lab} lines={lines} draft={draft.data ?? null} usableFiles={files.usable} />;
}

function BookingForm({
  lab,
  lines,
  draft,
  usableFiles,
}: {
  lab: LabDetail;
  lines: readonly PublicTest[];
  draft: Draft | null;
  usableFiles: ReadonlySet<string>;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const today = todayInKolkata();
  // The lab's request form for each material of the chosen tests.
  const offers = useMemo(() => materialOffers(lab, lines), [lab, lines]);
  // Read once: later saves of the draft must not refill the form.
  const [restored, setRestored] = useState(() =>
    draft
      ? { ...restoreBookingDraft(bookingDefaults(addDays(today, 3), offers), draft.data, offers, today, usableFiles), savedAt: draft.updatedAt }
      : null,
  );
  // Files being uploaded: the request waits for them.
  const [uploads, setUploads] = useState(0);
  const onUploading = (uploading: boolean) => setUploads((n) => n + (uploading ? 1 : -1));
  const resolver = useMemo(
    () =>
      bookingResolver({
        labSiteId: lab.id,
        scopeLineIds: lines.map((line) => line.id),
        offers,
        today,
      }),
    [lab.id, offers, lines, today],
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    reset,
    trigger,
    formState: { errors },
  } = useForm({ resolver, defaultValues: restored?.values ?? bookingDefaults(addDays(today, 3), offers) });

  /** The first material after `after` (then from the start) whose request form is not ready yet. */
  const nextToFill = (after: number): number | null => {
    const needed = materialsNeedingForm(offers);
    const forms = getValues('requestForms');
    const open = needed.filter((i) => Object.keys(materialFormErrors(offers[i]!, forms[i])).length > 0);
    return open.find((i) => i > after) ?? open[0] ?? null;
  };
  // One material's form open at a time: the first one still to fill in.
  const [openForm, setOpenForm] = useState<number | null>(() => nextToFill(-1));
  const doneWithForm = async (index: number) => {
    if (await trigger(`requestForms.${index}`)) setOpenForm(nextToFill(index));
  };

  const [hold, setHold] = useState<SlotHold | null>(null);
  const [holdLapsed, setHoldLapsed] = useState(false);
  const [slotError, setSlotError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const holdSlot = useSlotHold();
  const forgetDraft = useForgetDraft('booking_request', lab.id);
  const create = useCreateBooking();

  const [date, slotId, sampleCount, batchNo] = useWatch({
    control,
    name: ['requestedDate', 'slotId', 'sampleCount', 'batchNo'],
  });
  const dateOk = DATE.test(date) && date > today;
  const availability = useLabSlotAvailability(lab.id, dateOk ? date : null);
  const refetchSlots = availability.refetch;
  const duplicate = useDuplicateBatch(lab.id, batchNo);

  const dropSlot = () => {
    setValue('slotId', '');
    setHold(null);
  };

  // The hold ends by itself: free the choice, say so, and show what is left of the slots.
  useEffect(() => {
    if (!hold) return;
    const timer = setTimeout(
      () => {
        setValue('slotId', '');
        setHold(null);
        setHoldLapsed(true);
        void refetchSlots();
      },
      Math.max(0, Date.parse(hold.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [hold, refetchSlots, setValue]);

  const pickSlot = (nextSlotId: string) => {
    setValue('slotId', nextSlotId, { shouldValidate: Boolean(errors.slotId) });
    setHold(null);
    setHoldLapsed(false);
    setSlotError(null);
    if (!nextSlotId) return;
    holdSlot.mutate(
      { labSiteId: lab.id, slotId: nextSlotId, date },
      {
        onSuccess: (made) => {
          const current = getValues();
          if (current.slotId === made.slotId && current.requestedDate === made.date) setHold(made);
        },
        onError: (error) => {
          dropSlot();
          setSlotError(errorMessage(error));
        },
      },
    );
  };

  const submit = handleSubmit((draft) => {
    setFormError(null);
    create.mutate(
      { draft, slotHoldId: hold?.holdId ?? null },
      {
        onSuccess: (created) => {
          forgetDraft();
          toast(
            created.duplicateBatch
              ? `Request sent to ${lab.name}. Batch ${created.batchNo} also has an active booking with this lab (${created.duplicateBatch.code}).`
              : `Request sent to ${lab.name}`,
          );
          router.push(`/bookings/${created.id}`);
        },
        onError: (error) => {
          if (isApiError(error) && (error.code === 'SLOT_HOLD_EXPIRED' || error.code === 'SLOT_UNAVAILABLE')) {
            dropSlot();
            setHoldLapsed(error.code === 'SLOT_HOLD_EXPIRED');
            setSlotError(error.code === 'SLOT_UNAVAILABLE' ? error.message : null);
            void refetchSlots();
            setFormError(`${error.message} Pick a slot again, then send the request.`);
            return;
          }
          setFormError(
            applyApiError(error, setError, [...BOOKING_FIELDS, ...requestFormFieldPaths(offers)] as Path<BookingFormValues>[]),
          );
        },
      },
    );
  }, (invalid) => {
    // Open the first material whose request form has a problem, so the buyer sees it.
    const forms = (invalid.requestForms ?? []) as unknown as readonly unknown[];
    const first = Array.from(forms).findIndex(Boolean);
    if (first >= 0) setOpenForm(first);
  });

  const slots = availability.data?.slots ?? [];
  const busy = create.isPending;
  const uploading = uploads > 0;

  // Auto-save everything typed so far; stops once the request is being sent.
  const allValues = useWatch({ control }) as BookingFormValues;
  const autoSave = useAutoSave({
    kind: 'booking_request',
    scopeId: lab.id,
    data: toBookingDraftData(allValues, offers),
    enabled: !create.isPending && !create.isSuccess,
  });
  const discard = useDiscardDraft('booking_request', lab.id);
  const discardDraft = () =>
    discard.mutate(undefined, {
      onSuccess: () => {
        // The draft's uploads go with it.
        const { requestForms, documents } = getValues();
        for (const file of [...requestForms.flatMap((form) => form.file ?? []), ...documents]) discardUpload(file.id);
        const empty = bookingDefaults(addDays(today, 3), offers);
        dropSlot();
        reset(empty);
        autoSave.rebase(toBookingDraftData(empty, offers));
        setRestored(null);
        setOpenForm(nextToFill(-1));
      },
    });

  return (
    <form onSubmit={submit} noValidate>
      {restored ? (
        <div className="mb-[14px]">
          <RestoredDraftBanner savedAt={restored.savedAt} onDiscard={discardDraft} discarding={discard.isPending}>
            {restored.changedQuestions.length
              ? `${lab.name} has changed ${plural(restored.changedQuestions.length, 'question')} you had answered since (${restored.changedQuestions.join(', ')}); please answer ${restored.changedQuestions.length === 1 ? 'it' : 'them'} again.`
              : null}
            {restored.changedQuestions.length && restored.lostFiles.length ? ' ' : null}
            {restored.lostFiles.length
              ? `${plural(restored.lostFiles.length, 'file')} you had uploaded can no longer be used (${restored.lostFiles.join(', ')}); please upload ${restored.lostFiles.length === 1 ? 'it' : 'them'} again.`
              : null}
          </RestoredDraftBanner>
        </div>
      ) : null}
      <TwoColumn>
        <div>
          <Panel>
            <PanelHeader>
              <h2>Sample details</h2>
            </PanelHeader>
            <PanelBody>
              <FieldGrid>
                <Field label="Item name" error={errors.itemName?.message}>
                  <Input placeholder="TMT bars, 16 mm" {...register('itemName')} />
                </Field>
                <Field label="Material grade" optional error={errors.grade?.message}>
                  <Input placeholder="Fe 550D" {...register('grade')} />
                </Field>
                <Field label="Batch or lot number" error={errors.batchNo?.message}>
                  <Input placeholder="HT-2611-07" {...register('batchNo')} />
                </Field>
                <Field label="Number of samples" error={errors.sampleCount?.message}>
                  <Input type="number" inputMode="numeric" min={1} max={MAX_SAMPLES_PER_BOOKING} {...register('sampleCount')} />
                </Field>
                {duplicate ? (
                  <Banner tone="warn" flush className="col-span-full">
                    Batch {batchNo.trim()} already has an active booking with this lab ({duplicate.code}). You can still
                    continue.
                  </Banner>
                ) : null}
                <Field label="Quantity per sample" optional className="col-span-full" error={errors.qtyPerSample?.message}>
                  <Input placeholder={lines[0]?.minQty ?? '3 pieces × 600 mm'} {...register('qtyPerSample')} />
                </Field>
                <Field label="Hazard class" error={errors.hazardClass?.message}>
                  <Select {...register('hazardClass')}>
                    {HAZARD_CLASSES.map((hazard) => (
                      <option key={hazard} value={hazard}>
                        {HAZARD_LABEL[hazard]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="How will the sample reach the lab?" error={errors.dispatchMode?.message}>
                  <Controller
                    control={control}
                    name="dispatchMode"
                    render={({ field }) => (
                      <SegmentedControl
                        name="dispatchMode"
                        value={field.value}
                        onChange={field.onChange}
                        options={[...DISPATCH_MODES].reverse().map((mode) => ({ value: mode, label: DISPATCH_MODE_CHOICE[mode] }))}
                      />
                    )}
                  />
                </Field>
                <Field label="Expected arrival at lab" error={errors.requestedDate?.message}>
                  <Input
                    type="date"
                    min={addDays(today, 1)}
                    {...register('requestedDate', {
                      onChange: () => {
                        dropSlot();
                        setHoldLapsed(false);
                        setSlotError(null);
                      },
                    })}
                  />
                </Field>
                <Field
                  label="Slot"
                  hint={lab.receivingHours ? `Receiving hours: ${lab.receivingHours}` : undefined}
                  error={
                    slotError ??
                    (availability.isError ? errorMessage(availability.error) : undefined) ??
                    (dateOk && availability.data?.closed ? `The lab is closed on ${formatDate(date)}. Pick another date.` : undefined) ??
                    (dateOk && availability.data && !availability.data.closed && slots.length === 0
                      ? `The lab receives no samples on ${formatDate(date)}. Pick another date.`
                      : undefined) ??
                    errors.slotId?.message
                  }
                >
                  <Select
                    value={slotId}
                    disabled={!dateOk || availability.isPending || holdSlot.isPending || slots.length === 0}
                    onChange={(event) => pickSlot(event.target.value)}
                  >
                    <option value="">
                      {!dateOk ? 'Pick a date first' : availability.isPending ? 'Checking the lab’s slots…' : 'Choose a slot'}
                    </option>
                    {slots.map((slot) => (
                      <option key={slot.slotId} value={slot.slotId} disabled={!slot.available && slot.slotId !== slotId}>
                        {slotText(slot)} · {slot.available || slot.slotId === slotId ? `${slot.remaining} left` : 'full'}
                      </option>
                    ))}
                  </Select>
                </Field>
                {holdSlot.isPending ? (
                  <p className="col-span-full text-[13px] text-muted" role="status">
                    Holding the slot…
                  </p>
                ) : hold ? (
                  <HoldCountdown hold={hold} />
                ) : holdLapsed ? (
                  <Banner tone="warn" flush className="col-span-full">
                    <b>Your hold on the slot has ended.</b> Choose a slot again to keep going.
                  </Banner>
                ) : null}
                <Field label="Notes for the lab" optional className="col-span-full" error={errors.notes?.message}>
                  <Textarea placeholder="Specification limits, drawing number, anything the lab should know" {...register('notes')} />
                </Field>
              </FieldGrid>
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader>
              <h2>Test request form</h2>
            </PanelHeader>
            <PanelBody>
              <MaterialRequestForms
                control={control}
                offers={offers}
                errors={errors.requestForms}
                labName={lab.name}
                disabled={busy}
                onUploading={onUploading}
                open={openForm}
                onOpen={setOpenForm}
                onDone={(index) => void doneWithForm(index)}
              />
            </PanelBody>
          </Panel>
          <Panel>
            <PanelHeader>
              <h2>Documents</h2>
            </PanelHeader>
            <PanelBody className="grid gap-[14px]">
              <Field label="Other documents" optional hint="Drawings, specifications or a purchase order. PDF or image.">
                <Controller
                  control={control}
                  name="documents"
                  render={({ field }) => (
                    <UploadedFileList
                      kind="booking_doc"
                      value={field.value}
                      onChange={field.onChange}
                      kinds={['pdf', 'image']}
                      maxFiles={10}
                      disabled={busy}
                      onUploading={onUploading}
                    />
                  )}
                />
              </Field>
            </PanelBody>
          </Panel>
        </div>
        <EstimatePanel lines={lines} sampleCount={sampleCount}>
          <FormError>{formError}</FormError>
          <Button variant="primary" type="submit" className="mt-[14px] w-full" disabled={busy || uploading || holdSlot.isPending}>
            {busy ? 'Sending…' : uploading ? 'Uploading files…' : 'Send booking request'}
          </Button>
          <div className="mt-2">
            <DraftStatus status={autoSave.status} savedAt={autoSave.savedAt} />
          </div>
        </EstimatePanel>
      </TwoColumn>
    </form>
  );
}

/** "Book a test": the chosen tests of one lab, the sample details, a held slot, the documents and the estimate. */
export function BookTestView() {
  const { id } = useParams<{ id: string }>();
  const testIds = parseTestIds(useSearchParams().get('tests'));
  const lab = useLabDetail(id);

  if (lab.isPending) return <Loading />;
  if (lab.isError) {
    return (
      <Panel>
        <ErrorState title="Could not load this lab" onRetry={() => lab.refetch()}>
          {errorMessage(lab.error)}
        </ErrorState>
      </Panel>
    );
  }
  const lines = selectedTests(lab.data.tests, testIds);
  const back = labHref(lab.data.id, lines.map((line) => line.id));
  return (
    <>
      <ButtonLink href={back} variant="link">
        <Icon name="back" size={16} /> {lab.data.name}
      </ButtonLink>
      {!lab.data.bookable ? (
        <Panel className="mt-3">
          <EmptyState title="This lab can’t be booked right now." action={<ButtonLink href={back}>Back to {lab.data.name}</ButtonLink>}>
            The lab page says why.
          </EmptyState>
        </Panel>
      ) : lines.length === 0 ? (
        <Panel className="mt-3">
          <EmptyState title="Pick at least one test." action={<ButtonLink href={back}>Back to {lab.data.name}</ButtonLink>} />
        </Panel>
      ) : (
        <>
          <PageHeader
            className="mt-3"
            title="Book a test"
            sub={`${lab.data.name} gets your request and replies within its working hours. You pay only after the lab accepts.`}
          />
          <BookingFormWithDraft lab={lab.data} lines={lines} />
        </>
      )}
    </>
  );
}
