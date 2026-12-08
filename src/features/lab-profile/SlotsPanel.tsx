'use client';

import { useState } from 'react';
import { useForm, useWatch, type Control, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import { SLOT_LABELS, type LabSlot, type SetLabSlotsBody } from '@/contract';
import { Button, ErrorState, FormError, Input, Loading, Panel, PanelBody, PanelFooter, PanelHeader, Table, Td, Th, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { SLOT_LABEL_NAME, WEEKDAY_NAME, WEEKDAY_ORDER, slotsDefaults, slotsResolver, type SlotsFormValues } from './forms';
import { useLabSlots, useSetLabSlots } from './hooks';

function SlotCell({
  index,
  name,
  control,
  register,
  errors,
}: {
  index: number;
  name: string;
  control: Control<SlotsFormValues, unknown, SetLabSlotsBody>;
  register: UseFormRegister<SlotsFormValues>;
  errors: FieldErrors<SlotsFormValues>;
}) {
  const open = useWatch({ control, name: `cells.${index}.open` });
  const cellErrors = errors.cells?.[index];
  const message = cellErrors?.startTime?.message ?? cellErrors?.endTime?.message ?? cellErrors?.capacity?.message;
  return (
    <Td>
      <div className="flex items-center gap-2">
        <input
          type="checkbox"
          className="h-[18px] w-[18px] flex-none cursor-pointer accent-accent disabled:cursor-not-allowed"
          aria-label={`${name}: open`}
          {...register(`cells.${index}.open`)}
        />
        <Input
          type="time"
          className="h-9 w-[118px] flex-none px-2"
          aria-label={`${name}: from`}
          aria-invalid={cellErrors?.startTime ? true : undefined}
          disabled={!open}
          {...register(`cells.${index}.startTime`)}
        />
        <span className="text-muted">to</span>
        <Input
          type="time"
          className="h-9 w-[118px] flex-none px-2"
          aria-label={`${name}: to`}
          aria-invalid={cellErrors?.endTime ? true : undefined}
          disabled={!open}
          {...register(`cells.${index}.endTime`)}
        />
        <Input
          inputMode="numeric"
          className="h-9 w-[58px] flex-none px-2 text-right"
          aria-label={`${name}: bookings per day`}
          aria-invalid={cellErrors?.capacity ? true : undefined}
          disabled={!open}
          {...register(`cells.${index}.capacity`)}
        />
      </div>
      {message ? (
        <p role="alert" className="mt-1 text-[13px] text-bad">
          {message}
        </p>
      ) : null}
    </Td>
  );
}

function SlotsForm({ slots }: { slots: readonly LabSlot[] }) {
  const { toast } = useToast();
  const setSlots = useSetLabSlots();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm({ resolver: slotsResolver, defaultValues: slotsDefaults(slots) });

  const submit = handleSubmit((body) => {
    setFormError(null);
    setSlots.mutate(body, {
      onSuccess: (saved) => {
        reset(slotsDefaults(saved.slots));
        toast('Receiving slots saved');
      },
      onError: (error) => setFormError(errorMessage(error)),
    });
  });

  return (
    <form noValidate onSubmit={submit}>
      <Table>
        <thead>
          <tr>
            <Th>Day</Th>
            {SLOT_LABELS.map((label) => (
              <Th key={label}>
                {SLOT_LABEL_NAME[label]}
                <span className="font-normal"> · open, from, to, bookings per day</span>
              </Th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEEKDAY_ORDER.map((weekday, row) => (
            <tr key={weekday}>
              <Td className="align-middle font-medium whitespace-nowrap">{WEEKDAY_NAME[weekday]}</Td>
              {SLOT_LABELS.map((label, column) => (
                <SlotCell
                  key={label}
                  index={row * SLOT_LABELS.length + column}
                  name={`${WEEKDAY_NAME[weekday]} ${SLOT_LABEL_NAME[label].toLowerCase()}`}
                  control={control}
                  register={register}
                  errors={errors}
                />
              ))}
            </tr>
          ))}
        </tbody>
      </Table>
      <PanelFooter>
        <span className="min-w-0 flex-1 basis-[220px] text-[13px] text-muted">
          Buyers choose one of the open slots when they book. A slot stops being offered on a day once it has that many
          bookings.
          <FormError>{formError ?? errors.root?.message}</FormError>
        </span>
        <Button type="submit" variant="primary" disabled={setSlots.isPending || !isDirty}>
          {setSlots.isPending ? 'Saving…' : 'Save slots'}
        </Button>
      </PanelFooter>
    </form>
  );
}

/** The weekly pattern of receiving slots: a morning and an afternoon slot per weekday, each with a capacity. */
export function SlotsPanel() {
  const slots = useLabSlots();
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Receiving slots</h2>
      </PanelHeader>
      {slots.isPending ? (
        <Loading />
      ) : slots.isError ? (
        <ErrorState title="Could not load your slots" onRetry={() => slots.refetch()}>
          {errorMessage(slots.error)}
        </ErrorState>
      ) : (
        <>
          {slots.data.slots.length === 0 ? (
            <PanelBody className="pb-0">
              <p className="text-[14px] text-muted">
                No slots yet. Tick the times you receive samples and say how many bookings you take in each.
              </p>
            </PanelBody>
          ) : null}
          <SlotsForm slots={slots.data.slots} />
        </>
      )}
    </Panel>
  );
}
