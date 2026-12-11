'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Button, ErrorState, Field, FormError, Input, Loading, Panel, PanelBody, PanelHeader, useToast } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { formatDate, todayInKolkata } from '@/lib/format';
import { holidayResolver } from './forms';
import { useLabHolidays, useSetLabHolidays } from './hooks';

function HolidaysEditor({ dates }: { dates: readonly string[] }) {
  const { toast } = useToast();
  const setHolidays = useSetLabHolidays();
  const [formError, setFormError] = useState<string | null>(null);
  const resolver = useMemo(() => holidayResolver(dates), [dates]);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ resolver, defaultValues: { date: '' } });

  const save = (body: { dates: string[] }, done: string) => {
    setFormError(null);
    setHolidays.mutate(body, {
      onSuccess: () => {
        reset({ date: '' });
        toast(done);
      },
      onError: (error) => setFormError(errorMessage(error)),
    });
  };

  const add = handleSubmit((body) => save(body, 'Holiday added'));
  const today = todayInKolkata();

  return (
    <PanelBody className="grid gap-[14px]">
      <p className="text-[14px] text-muted">Dates the lab is closed. Buyers cannot choose these days for their samples to arrive.</p>
      {dates.length === 0 ? (
        <p className="text-[14px]">No holidays listed.</p>
      ) : (
        <ul className="flex flex-wrap gap-2">
          {dates.map((date) => (
            <li
              key={date}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2 py-[3px] pr-[5px] pl-3 text-[13px] font-medium"
            >
              <span className={date < today ? 'text-muted' : undefined}>{formatDate(date)}</span>
              <button
                type="button"
                aria-label={`Remove ${formatDate(date)}`}
                disabled={setHolidays.isPending}
                className="grid h-[22px] w-[22px] place-items-center rounded-full text-muted hover:bg-surface hover:text-bad disabled:opacity-50"
                onClick={() => save({ dates: dates.filter((d) => d !== date) }, 'Holiday removed')}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <form noValidate onSubmit={add} className="flex flex-wrap items-end gap-[10px]">
        <Field label="Add a date" error={errors.date?.message} className="w-[200px] max-[600px]:w-full">
          <Input type="date" min={today} {...register('date')} />
        </Field>
        <Button type="submit" disabled={setHolidays.isPending} className={errors.date ? 'mb-[25px]' : undefined}>
          {setHolidays.isPending ? 'Saving…' : 'Add holiday'}
        </Button>
      </form>
      <FormError className="mt-0">{formError}</FormError>
    </PanelBody>
  );
}

/** The lab's closed dates. Each add or remove saves the whole list. */
export function HolidaysPanel() {
  const holidays = useLabHolidays();
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Holidays</h2>
      </PanelHeader>
      {holidays.isPending ? (
        <Loading />
      ) : holidays.isError ? (
        <ErrorState title="Could not load your holidays" onRetry={() => holidays.refetch()}>
          {errorMessage(holidays.error)}
        </ErrorState>
      ) : (
        <HolidaysEditor dates={holidays.data.dates} />
      )}
    </Panel>
  );
}
