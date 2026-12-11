'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { BookingListItem, ReportBrief } from '@/contract';
import { Chip, EmptyState, ErrorState, Loading, PageHeader, Pager, Panel, Table, Td, Th } from '@/components/ui';
import { BOOKINGS_PAGE_SIZE, useBookings } from '@/features/booking/hooks';
import { samplesText } from '@/features/booking/labels';
import { errorMessage } from '@/lib/forms';
import { formatDate } from '@/lib/format';
import { coverageLabel } from './coverage';
import { OpenButtons } from '@/features/files/OpenButtons';
import { useOpenReport } from './hooks';

/** The sample a report covers, by name; every sample's name for an older whole-booking report. */
function sampleOf(item: Pick<BookingListItem, 'samples'>, report: Pick<ReportBrief, 'sampleRef'>): string {
  const sample = item.samples.find((entry) => entry.sampleRef === report.sampleRef);
  return sample ? sample.name : samplesText(item.samples.map((entry) => entry.name));
}

/**
 * The buyer's Reports page: every current released report of the organisation, newest booking
 * first. No pass/fail column: the platform holds the lab's PDF, not its results.
 */
export function BuyerReports() {
  const [page, setPage] = useState(1);
  const list = useBookings({ hasReport: true, page, pageSize: BOOKINGS_PAGE_SIZE });
  const { open, isOpening } = useOpenReport();
  const rows = list.data?.items.flatMap((item) => item.reports.map((report) => ({ item, report }))) ?? [];

  return (
    <>
      <PageHeader
        title="Reports"
        sub="Reports released to your organisation. Each one can be checked on the verify page with its ULR."
      />
      <Panel aria-busy={list.isFetching}>
        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState title="Could not load the reports" onRetry={() => list.refetch()}>
            {errorMessage(list.error)}
          </ErrorState>
        ) : rows.length === 0 ? (
          <EmptyState title="No reports yet.">Reports appear here as soon as a lab releases them.</EmptyState>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>ULR</Th>
                  <Th>Sample</Th>
                  <Th>Lab</Th>
                  <Th>Issued</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ item, report }) => (
                  <tr key={report.id}>
                    <Td>
                      <span className="font-medium">{report.ulr}</span>
                      {report.version > 1 ? <Chip className="ml-2">v{report.version}</Chip> : null}
                      {report.reportNumber ? <div className="text-[13px] text-muted">Report no. {report.reportNumber}</div> : null}
                      <div className="text-[13px] text-muted">{coverageLabel(report)}</div>
                    </Td>
                    <Td>
                      {sampleOf(item, report)}
                      <div className="text-[13px] text-muted">
                        <Link href={`/bookings/${item.id}`} className="hover:underline">
                          {item.code}
                        </Link>
                      </div>
                    </Td>
                    <Td>{item.lab.name}</Td>
                    <Td className="whitespace-nowrap">{formatDate(report.releasedAt)}</Td>
                    <Td num>
                      <span className="inline-flex gap-2">
                        <OpenButtons
                          name={`report ${report.ulr}`}
                          onOpen={(mode) => void open(report.id, mode)}
                          busy={(mode) => isOpening(report.id, mode)}
                        />
                      </span>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={list.data.page} pageSize={BOOKINGS_PAGE_SIZE} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
