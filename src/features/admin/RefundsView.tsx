'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { AdminRefund, RefundStatus } from '@/contract';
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
import { REFUND_TRIGGER_LABEL } from '@/features/booking/labels';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatINR } from '@/lib/format';
import { ProcessRefundDialog } from './BookingAdminDialogs';
import { ADMIN_PAGE_SIZE, useAdminRefunds } from './hooks';

const CHOICES: readonly { value: RefundStatus | undefined; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'processed', label: 'Processed' },
  { value: undefined, label: 'All' },
];

/** Admin: Refunds created by the refund rules. Pending first, oldest first; process each through the gateway. */
export function RefundsView() {
  const [status, setStatus] = useState<RefundStatus | undefined>('pending');
  const [page, setPage] = useState(1);
  const [processing, setProcessing] = useState<AdminRefund | null>(null);
  const list = useAdminRefunds({ status, page, pageSize: ADMIN_PAGE_SIZE });

  return (
    <>
      <PageHeader
        title="Refunds"
        sub="Refunds are created by the refund rules (buyer cancels, lab cancels, sample rejected at intake, cancelled by Lab Connect). Process them to return money to the buyer."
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
          <ErrorState title="Could not load the refunds" onRetry={() => list.refetch()}>
            {errorMessage(list.error)}
          </ErrorState>
        ) : list.data.items.length === 0 ? (
          <EmptyState title={status === 'pending' ? 'No refunds to process.' : 'No refunds.'}>
            Cancelling a paid booking or rejecting a sample at intake creates one.
          </EmptyState>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Booking</Th>
                  <Th>Buyer</Th>
                  <Th>Reason</Th>
                  <Th num>Amount</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((refund) => (
                  <tr key={refund.id}>
                    <Td className="min-w-[120px]">
                      <Link href={`/bookings/${refund.booking.id}`} className="font-medium">
                        {refund.booking.code}
                      </Link>
                      <div className="text-[13px] text-muted">{formatDate(refund.createdAt)}</div>
                    </Td>
                    <Td className="min-w-[160px]">
                      {refund.buyerOrgName}
                      <div className="text-[13px] text-muted">{refund.labName}</div>
                    </Td>
                    <Td className="min-w-[200px] text-[13px]">
                      <div className="first-letter:uppercase">{REFUND_TRIGGER_LABEL[refund.trigger]}</div>
                      {refund.note ? <div className="text-muted">“{refund.note}”</div> : null}
                    </Td>
                    <Td num className="whitespace-nowrap">
                      <b className="font-medium">{formatINR(refund.amountPaise)}</b>
                      {refund.feeWithheldPaise ? (
                        <div className="text-[13px] text-muted">{formatINR(refund.feeWithheldPaise)} fee kept</div>
                      ) : null}
                    </Td>
                    <Td num>
                      {refund.status === 'pending' ? (
                        <Button size="sm" variant="primary" onClick={() => setProcessing(refund)}>
                          Process refund
                        </Button>
                      ) : (
                        <>
                          <Chip tone="good">Processed</Chip>
                          <div className="mt-1 text-[13px] whitespace-nowrap text-muted">
                            {[refund.gatewayRef, refund.processedAt ? formatDate(refund.processedAt) : null].filter(Boolean).join(' · ')}
                          </div>
                        </>
                      )}
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
            <Pager page={list.data.page} pageSize={ADMIN_PAGE_SIZE} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
      {processing ? (
        <ProcessRefundDialog
          refund={processing}
          bookingId={processing.booking.id}
          bookingCode={processing.booking.code}
          buyerName={processing.buyerOrgName}
          onClose={() => setProcessing(null)}
        />
      ) : null}
    </>
  );
}
