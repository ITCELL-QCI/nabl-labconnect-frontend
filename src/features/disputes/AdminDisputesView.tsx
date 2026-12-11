'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { AdminDispute, DisputeStatus } from '@/contract';
import {
  Button,
  Chip,
  EmptyState,
  ErrorState,
  FilterChip,
  FilterRow,
  Loading,
  PageHeader,
  Pager,
  Panel,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { samplesText } from '@/features/booking/labels';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatDateTime } from '@/lib/format';
import { CloseDisputeDialog } from './DisputeDialogs';
import { DISPUTE_REASON_LABEL, DISPUTE_STATUS } from './forms';
import { DISPUTES_PAGE_SIZE, useAdminDisputes } from './hooks';

const CHOICES: readonly { value: DisputeStatus | undefined; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'closed', label: 'Closed' },
  { value: undefined, label: 'All' },
];

/** Admin: Disputes. Open ones first, oldest first; each is closed with a note. No money moves. */
export function AdminDisputesView() {
  const [status, setStatus] = useState<DisputeStatus | undefined>('open');
  const [page, setPage] = useState(1);
  const [closing, setClosing] = useState<AdminDispute | null>(null);
  const list = useAdminDisputes({ status, page, pageSize: DISPUTES_PAGE_SIZE });

  return (
    <>
      <PageHeader
        title="Disputes"
        sub="Buyers can dispute a report within the dispute window after release. Review it with the lab, then close it with a note to both. Closing never moves money."
      />
      <FilterRow role="group" aria-label="Show">
        {CHOICES.map((choice) => (
          <FilterChip
            key={choice.label}
            on={status === choice.value}
            onClick={() => {
              setStatus(choice.value);
              setPage(1);
            }}
          >
            {choice.label}
          </FilterChip>
        ))}
      </FilterRow>
      <Panel aria-busy={list.isFetching}>
        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState title="Could not load the disputes" onRetry={() => list.refetch()}>
            {errorMessage(list.error)}
          </ErrorState>
        ) : list.data.items.length === 0 ? (
          <EmptyState title={status === 'open' ? 'No open disputes.' : 'No disputes.'}>Disputes raised by buyers appear here.</EmptyState>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Booking</Th>
                  <Th>Buyer and lab</Th>
                  <Th>Dispute</Th>
                  <Th>Status</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((dispute) => (
                  <tr key={dispute.id}>
                    <Td className="min-w-[140px]">
                      <Link href={`/bookings/${dispute.booking.id}`} className="font-medium">
                        {dispute.booking.code}
                      </Link>
                      <div className="text-[13px] text-muted">
                        {samplesText(dispute.booking.sampleNames)}
                      </div>
                    </Td>
                    <Td className="min-w-[160px]">
                      {dispute.buyerOrgName}
                      <div className="text-[13px] text-muted">{dispute.labName}</div>
                    </Td>
                    <Td className="min-w-[240px]">
                      <b className="font-medium">{DISPUTE_REASON_LABEL[dispute.reason]}</b>
                      <div className="text-[14px]">“{dispute.note}”</div>
                      <div className="text-[13px] text-muted">
                        {dispute.raisedByName}, {formatDateTime(dispute.raisedAt)}
                      </div>
                      {dispute.status === 'closed' ? (
                        <div className="mt-1 text-[13px]">
                          <span className="text-muted">
                            {dispute.closedByRole === 'lab' ? 'Settled by the lab' : 'Closed'}
                            {dispute.closedByName ? ` by ${dispute.closedByName}` : ''}
                            {dispute.closedAt ? ` on ${formatDate(dispute.closedAt)}` : ''}
                            {dispute.adminNote ? ':' : ''}
                          </span>
                          {dispute.adminNote ? ` ${dispute.adminNote}` : ''}
                        </div>
                      ) : null}
                    </Td>
                    <Td>
                      <Chip tone={DISPUTE_STATUS[dispute.status].tone}>{DISPUTE_STATUS[dispute.status].label}</Chip>
                    </Td>
                    <Td num>
                      {dispute.status === 'open' ? (
                        <Button size="sm" variant="primary" onClick={() => setClosing(dispute)}>
                          Close with note
                        </Button>
                      ) : null}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={list.data.page} pageSize={DISPUTES_PAGE_SIZE} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
      {closing ? (
        <CloseDisputeDialog
          dispute={closing}
          bookingId={closing.booking.id}
          bookingCode={closing.booking.code}
          onClose={() => setClosing(null)}
        />
      ) : null}
    </>
  );
}
