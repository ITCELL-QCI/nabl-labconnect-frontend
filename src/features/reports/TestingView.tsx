'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { BookingListItem } from '@/contract';
import { Button, Chip, EmptyState, ErrorState, Icon, Loading, PageHeader, Panel } from '@/components/ui';
import { BookingRows } from '@/features/booking/BookingRows';
import { useBookings } from '@/features/booking/hooks';
import { SAMPLE_STATUS_META, samplesText } from '@/features/booking/labels';
import { errorMessage } from '@/lib/forms';
import { formatDate, todayInKolkata } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { ReportWorkDialog } from './ReportDialogs';

const QUEUE = { pageSize: 50 } as const;

function BenchCard({ item, today, onUpload }: { item: BookingListItem; today: string; onUpload: () => void }) {
  const due = item.deadlines.reportDueDate;
  const late = due !== null && due < today;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[18px] gap-y-2 border-b border-line p-[18px] last:border-b-0 max-[600px]:grid-cols-[minmax(0,1fr)]">
      <div className="min-w-0">
        <h3 className="text-[16px]">{item.labSampleIds.length ? item.labSampleIds.join(', ') : item.code}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted">
          <Link href={`/bookings/${item.id}`} className="hover:underline">
            {item.code}
          </Link>
          <span>{samplesText(item.samples.map((sample) => sample.name))}</span>
          <span>{item.buyer.orgName}</span>
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 max-[600px]:flex-row max-[600px]:items-center max-[600px]:justify-between">
        {due ? <Chip tone={late ? 'bad' : 'info'}>Due {formatDate(due)}</Chip> : null}
        <Button size="sm" variant="primary" onClick={onUpload}>
          <Icon name="upload" size={16} /> Upload report
        </Button>
      </div>
      <div className="col-span-full grid gap-3 text-[14px]">
        {item.samples.map((sample) => {
          const status = SAMPLE_STATUS_META[sample.status];
          return (
            <div key={sample.id} className="grid gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <b className="font-medium">{sample.name}</b>
                <span className="text-[13px] text-muted">{sample.sampleRef}</span>
                <Chip tone={status.tone}>{status.label}</Chip>
              </div>
              {item.lines
                .filter((line) => line.sampleId === sample.id)
                .map((line, index) => (
                  <div key={index} className="flex justify-between gap-3 border-t border-dashed border-line pt-[6px]">
                    <span className="min-w-0">{line.parameter}</span>
                    <span className="text-[13px] text-muted">{line.method}</span>
                  </div>
                ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Testing: the samples on the bench, report due date first. "Upload report" takes the lab's own
 * signed PDF and ULR for each sample; the lab releases samples one or more at a time.
 */
export function TestingView() {
  const now = useNow();
  const today = todayInKolkata(now);
  const [working, setWorking] = useState<BookingListItem | null>(null);
  const bench = useBookings({ ...QUEUE, status: 'IN_TESTING', sort: 'report_due' });
  const released = useBookings({ pageSize: 10, status: 'RELEASED,DISPUTED', sort: 'recent' });

  return (
    <>
      <PageHeader
        title="Testing"
        sub="Upload each sample’s signed report PDF and type its ULR. Confirm the booking ID first so the report lands on the right booking, then release it."
      />
      <Panel aria-busy={bench.isFetching}>
        {bench.isPending ? (
          <Loading />
        ) : bench.isError ? (
          <ErrorState title="Could not load the samples in testing" onRetry={() => bench.refetch()}>
            {errorMessage(bench.error)}
          </ErrorState>
        ) : bench.data.items.length === 0 ? (
          <EmptyState title="Nothing on the bench.">Samples appear here after intake.</EmptyState>
        ) : (
          bench.data.items.map((item) => (
            <BenchCard key={item.id} item={item} today={today} onUpload={() => setWorking(item)} />
          ))
        )}
      </Panel>
      {released.data?.items.length ? (
        <>
          <h2 className="mt-6 mb-[10px]">Recently released</h2>
          <Panel>
            <BookingRows items={released.data.items} role="lab" />
          </Panel>
        </>
      ) : null}
      {working ? <ReportWorkDialog bookingId={working.id} code={working.code} onClose={() => setWorking(null)} /> : null}
    </>
  );
}
