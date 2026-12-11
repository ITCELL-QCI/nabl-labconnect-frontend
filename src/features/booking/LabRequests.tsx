'use client';

import type { BookingListItem } from '@/contract';
import {
  Banner,
  Button,
  ButtonLink,
  Chip,
  EmptyState,
  ErrorState,
  Loading,
  PageHeader,
  Panel,
  Row,
} from '@/components/ui';
import { useLabProfile } from '@/features/lab-profile/hooks';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatINR, plural, timeLeft } from '@/lib/format';
import { useSession } from '@/lib/session-context';
import { useNow } from '@/lib/use-now';
import { useBookingActionUi, type ActionTarget } from './ActionDialogs';
import { BookingRows } from './BookingRows';
import { useBookings } from './hooks';
import { HAZARD_LABEL, samplesText } from './labels';

const HOUR = 3_600_000;
const QUEUE = { pageSize: 50 } as const;

function toTarget(item: BookingListItem): ActionTarget {
  return { id: item.id, code: item.code, requestedDate: item.requestedDate, lines: item.lines };
}

function RequestCard({ item, now, busy, start }: {
  item: BookingListItem;
  now: number;
  busy: boolean;
  start: ReturnType<typeof useBookingActionUi>['start'];
}) {
  const deadline = item.deadlines.labRespondBy;
  const urgent = deadline !== null && Date.parse(deadline) - now < 2 * HOUR;
  // The API refuses a decision after the deadline; the sweep job then expires the request.
  const overdue = deadline !== null && Date.parse(deadline) <= now;
  const unpriced = item.lines.some((line) => line.unitPricePaise === null);
  const target = toTarget(item);
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[18px] gap-y-[6px] border-b border-line p-[18px] last:border-b-0 max-[600px]:grid-cols-[minmax(0,1fr)]">
      <div className="min-w-0">
        <h3 className="text-[16px]">
          {item.code} · {samplesText(item.samples.map((sample) => sample.name))}
        </h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <span>{item.buyer.orgName}</span>
          <span>{plural(item.samples.length, 'sample')}</span>
          <span>Arrives {formatDate(item.requestedDate)}</span>
          {item.hazardClass !== 'none' ? <Chip tone="warn">Hazard: {HAZARD_LABEL[item.hazardClass]}</Chip> : null}
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 text-right max-[600px]:flex-row max-[600px]:items-center max-[600px]:justify-between">
        <Chip tone={urgent ? 'bad' : 'info'}>{timeLeft(deadline, now)}</Chip>
        <span className="font-semibold whitespace-nowrap">{formatINR(item.testsPaise)}</span>
      </div>
      <div className="col-span-full mt-[6px] grid gap-1 text-[14px]">
        {item.samples.map((sample) => (
          <div key={sample.id} className="grid gap-1">
            {item.samples.length > 1 ? (
              <div className="mt-1 text-[13px] font-semibold">
                {sample.sampleRef} · {sample.name}
              </div>
            ) : null}
            {item.lines
              .filter((line) => line.sampleId === sample.id)
              .map((line, index) => (
                <div key={index} className="flex justify-between gap-3 border-t border-dashed border-line pt-[6px]">
                  <span className="min-w-0">
                    {line.parameter} <span className="text-[13px] text-muted">· {line.method}</span>
                    {line.isAccredited ? null : (
                      <>
                        {' '}
                        <Chip tone="warn">Non-accredited</Chip>
                      </>
                    )}
                  </span>
                  <span className="text-[13px] whitespace-nowrap">
                    {line.unitPricePaise === null ? 'Price on request' : formatINR(line.unitPricePaise)}
                  </span>
                </div>
              ))}
          </div>
        ))}
        {unpriced ? (
          <p className="text-[13px] text-warn">Includes a “price on request” test: type its price when you accept.</p>
        ) : null}
        {overdue ? (
          <p className="text-[13px] text-bad">The time to reply has passed. This request expires shortly.</p>
        ) : null}
        <Row className="mt-2">
          <Button variant="primary" size="sm" disabled={busy || overdue} onClick={() => start('accept', target)}>
            Review and accept
          </Button>
          <Button size="sm" variant="danger" disabled={busy || overdue} onClick={() => start('reject', target)}>
            Reject request
          </Button>
          <ButtonLink href={`/bookings/${item.id}`} variant="link" size="sm">
            Details
          </ButtonLink>
        </Row>
      </div>
    </div>
  );
}

function RowsSection({ title, status }: { title: string; status: string }) {
  const list = useBookings({ ...QUEUE, status, sort: 'recent' });
  if (!list.data?.items.length) return null;
  return (
    <>
      <h2 className="mt-6 mb-[10px]">{title}</h2>
      <Panel>
        <BookingRows items={list.data.items} role="lab" />
      </Panel>
    </>
  );
}

/** The lab's inbox: new requests with the reply countdown and inline decisions, then what it is waiting on. */
export function LabRequests() {
  const session = useSession();
  const now = useNow();
  const profile = useLabProfile();
  const requests = useBookings({ ...QUEUE, status: 'REQUESTED', sort: 'reply_deadline' });
  const actions = useBookingActionUi();

  return (
    <>
      <PageHeader
        title="Booking requests"
        sub={`${session?.orgName ? `${session.orgName} · ` : ''}reply before the timer runs out, or the request expires.`}
      />
      {profile.data && !profile.data.acceptingBookings ? (
        <Banner tone="warn">New bookings are paused. Turn them back on in Lab profile.</Banner>
      ) : null}
      <Panel aria-busy={requests.isFetching}>
        {requests.isPending ? (
          <Loading />
        ) : requests.isError ? (
          <ErrorState title="Could not load the requests" onRetry={() => requests.refetch()}>
            {errorMessage(requests.error)}
          </ErrorState>
        ) : requests.data.items.length === 0 ? (
          <EmptyState title="No new requests.">New booking requests appear here with a reply timer.</EmptyState>
        ) : (
          requests.data.items.map((item) => (
            <RequestCard key={item.id} item={item} now={now} busy={actions.busyId === item.id} start={actions.start} />
          ))
        )}
      </Panel>
      <RowsSection title="Payment received" status="PAID" />
      <RowsSection title="Waiting for buyer" status="COUNTERED,ACCEPTED" />
      {actions.dialogs}
    </>
  );
}
