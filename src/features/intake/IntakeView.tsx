'use client';

import { useMutation } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { findIntakeQuerySchema, type BookingDetail, type BookingListItem } from '@/contract';
import { isExitStatus, BOOKING_STATUS_META } from '@/components/booking';
import {
  Button,
  ButtonLink,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  Loading,
  PageHeader,
  Panel,
  useToast,
} from '@/components/ui';
import { BookingRows } from '@/features/booking/BookingRows';
import { useBookings } from '@/features/booking/hooks';
import { FLAG_LABEL, HAZARD_LABEL, samplesText } from '@/features/booking/labels';
import { callApi, isApiError } from '@/lib/api';
import { contractResolver, errorMessage } from '@/lib/forms';
import { formatDate, plural } from '@/lib/format';
import { CheckInByIdDialog, CheckInDialog } from './CheckInDialog';

const QUEUE = { pageSize: 50 } as const;
const CHECKABLE = ['SHIPPED', 'AWAITING_DROP'] as const;

function canCheckIn(status: string): boolean {
  return (CHECKABLE as readonly string[]).includes(status);
}

const findResolver = contractResolver(findIntakeQuerySchema, (values: { code: string }) => ({ code: values.code }));

/** "Booking ID from the sample slip" and "Find booking". */
function FindForm({ onFound }: { onFound: (booking: BookingDetail) => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const find = useMutation({ mutationFn: (code: string) => callApi('labIntakeFind', { query: { code } }) });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: findResolver, defaultValues: { code: '' } });

  const submit = handleSubmit(({ code }) => {
    setFormError(null);
    find.mutate(code, {
      onSuccess: onFound,
      onError: (error) =>
        setFormError(
          isApiError(error) && error.status === 404
            ? `No booking ${code} exists for your lab. Do not accept the sample: hold it and contact Lab Connect.`
            : errorMessage(error),
        ),
    });
  });

  return (
    <Panel className="mb-4">
      <form onSubmit={submit} noValidate className="flex flex-wrap items-start gap-3 p-[18px]">
        <Field
          label="Booking ID or sample reference from the slip"
          className="min-w-[200px] flex-1"
          error={errors.code ? 'Enter a booking ID like LS-24804, or a sample reference like LS-24804-S2' : undefined}
        >
          <Input placeholder="LS-24804" autoComplete="off" {...register('code')} />
        </Field>
        <Button type="submit" variant="primary" className="mt-[23px]" disabled={find.isPending}>
          {find.isPending ? 'Finding…' : 'Find booking'}
        </Button>
        <FormError className="basis-full">{formError}</FormError>
      </form>
    </Panel>
  );
}

function ExpectedCard({ item, onCheckIn }: { item: BookingListItem; onCheckIn: (id: string) => void }) {
  const due = item.dispatch?.expectedArrival ?? item.requestedDate;
  const sent = canCheckIn(item.status);
  const accepted = item.samples.filter((sample) => sample.status === 'accepted');
  const expected = accepted.length ? accepted : item.samples;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[18px] gap-y-2 border-b border-line p-[18px] last:border-b-0 max-[600px]:grid-cols-[minmax(0,1fr)]">
      <div className="min-w-0">
        <h3 className="text-[16px]">
          <Link href={`/bookings/${item.id}`} className="hover:underline">
            {item.code}
          </Link>{' '}
          · {samplesText(expected.map((sample) => sample.name))}
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span>{item.buyer.orgName}</span>
          <span>{plural(expected.length, 'sample')}</span>
          {item.dispatch ? (
            <span>
              {item.dispatch.mode === 'courier'
                ? `${item.dispatch.courierName ?? 'Courier'} · AWB ${item.dispatch.awbNo ?? '—'}`
                : 'Drop in person'}
            </span>
          ) : (
            <Chip>Not sent yet</Chip>
          )}
          {item.flags.includes('not_arrived') ? <Chip tone="bad">Late</Chip> : null}
          {item.flags
            .filter((flag) => flag !== 'not_arrived')
            .map((flag) => (
              <Chip key={flag} tone="bad">
                {FLAG_LABEL[flag]}
              </Chip>
            ))}
          {item.hazardClass !== 'none' ? <Chip tone="warn">{HAZARD_LABEL[item.hazardClass]}</Chip> : null}
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 max-[600px]:flex-row max-[600px]:items-center max-[600px]:justify-between">
        <span className="text-[13px] text-muted">Due {formatDate(due)}</span>
        <Button
          size="sm"
          variant="primary"
          disabled={!sent}
          title={sent ? undefined : 'The buyer has not recorded the dispatch yet'}
          onClick={() => onCheckIn(item.id)}
        >
          Check in
        </Button>
      </div>
    </div>
  );
}

/** Sample intake: find a booking from its slip, the samples expected, and those waiting on the buyer's consent. */
export function IntakeView() {
  const router = useRouter();
  const { toast } = useToast();
  const [checking, setChecking] = useState<{ booking: BookingDetail } | { id: string } | null>(null);
  const expected = useBookings({ ...QUEUE, status: 'PAID,SHIPPED,AWAITING_DROP', sort: 'arrival' });
  const onHold = useBookings({ ...QUEUE, status: 'DEVIATION_PENDING', sort: 'recent' });

  const onFound = (booking: BookingDetail) => {
    if (canCheckIn(booking.status)) {
      setChecking({ booking });
    } else if (booking.status === 'PAID') {
      toast(`${booking.code} is paid but the buyer has not recorded the dispatch yet. Check it in once they do.`, { tone: 'bad' });
    } else if (isExitStatus(booking.status)) {
      toast(`${booking.code} is ${BOOKING_STATUS_META[booking.status].label.toLowerCase()}. Do not test it; hold it for return.`, {
        tone: 'bad',
      });
    } else {
      router.push(`/bookings/${booking.id}`);
    }
  };

  return (
    <>
      <PageHeader
        title="Sample intake"
        sub="Check each arriving sample against its booking: booking ID on the slip, seal, quantity and condition."
      />
      <FindForm onFound={onFound} />
      <h2 className="mt-[6px] mb-[10px]">Expected samples</h2>
      <Panel aria-busy={expected.isFetching}>
        {expected.isPending ? (
          <Loading />
        ) : expected.isError ? (
          <ErrorState title="Could not load the expected samples" onRetry={() => expected.refetch()}>
            {errorMessage(expected.error)}
          </ErrorState>
        ) : expected.data.items.length === 0 ? (
          <EmptyState title="No samples expected.">Paid bookings appear here until the sample is checked in.</EmptyState>
        ) : (
          expected.data.items.map((item) => <ExpectedCard key={item.id} item={item} onCheckIn={(id) => setChecking({ id })} />)
        )}
      </Panel>
      {onHold.data?.items.length ? (
        <>
          <h2 className="mt-6 mb-[10px]">On hold, waiting for buyer consent</h2>
          <Panel>
            <BookingRows items={onHold.data.items} role="lab" />
          </Panel>
        </>
      ) : null}
      {onHold.isError ? (
        <p className="mt-4 text-[13px] text-bad">
          Could not load the bookings on hold. <ButtonLink href="/lab/bookings" variant="link" size="sm">See all bookings</ButtonLink>
        </p>
      ) : null}
      {checking === null ? null : 'booking' in checking ? (
        <CheckInDialog booking={checking.booking} onClose={() => setChecking(null)} />
      ) : (
        <CheckInByIdDialog bookingId={checking.id} onClose={() => setChecking(null)} />
      )}
    </>
  );
}
