'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LEDGER_ACCOUNTS, LEDGER_ENTRY_TYPES, type AdminLedger, type LedgerAccount, type LedgerEntryType } from '@/contract';
import {
  EmptyState,
  ErrorState,
  Field,
  Loading,
  PageHeader,
  Pager,
  Panel,
  PanelBody,
  PanelHeader,
  Select,
  Stat,
  StatGrid,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { LEDGER_TYPE_LABEL, signedAmount } from '@/features/lab-money/disburse';
import { cx } from '@/lib/cx';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatINR } from '@/lib/format';
import { ADMIN_PAGE_SIZE, useAdminLedger } from './hooks';

export const ACCOUNT_LABEL: Record<LedgerAccount, string> = {
  lab_pending: 'Lab pending',
  lab_available: 'Lab available',
  platform: 'Platform',
  tax: 'Tax',
};

function SummaryTiles({ summary }: { summary: AdminLedger['summary'] }) {
  return (
    <StatGrid>
      <Stat value={formatINR(summary.collectedPaise)} label="Collected from buyers" />
      <Stat value={formatINR(summary.labPendingPaise)} label="Held until reports are released" />
      <Stat value={formatINR(summary.labAvailablePaise)} label="Available to labs" />
      <Stat value={formatINR(summary.paidOutPaise)} label="Paid out to labs" />
      <Stat
        value={formatINR(summary.refundedPaise)}
        label={`Refunded${summary.refundPendingPaise ? ` (${formatINR(summary.refundPendingPaise)} pending)` : ''}`}
      />
      <Stat value={formatINR(summary.platformRevenuePaise)} label="Platform fee + commission" />
      <Stat value={formatINR(summary.taxPaise)} label="GST on the platform fee" />
    </StatGrid>
  );
}

/** Admin: the platform ledger. Totals across every account, then the entries, newest first. */
export function LedgerView() {
  const [page, setPage] = useState(1);
  const [account, setAccount] = useState<LedgerAccount | ''>('');
  const [type, setType] = useState<LedgerEntryType | ''>('');
  const ledger = useAdminLedger({ page, pageSize: ADMIN_PAGE_SIZE, account: account || undefined, type: type || undefined });

  return (
    <>
      <PageHeader title="Ledger" sub="Collections, lab shares, refunds, payouts and platform revenue. A lab’s balance is the sum of its entries." />
      {ledger.isPending ? (
        <Panel>
          <Loading />
        </Panel>
      ) : ledger.isError ? (
        <Panel>
          <ErrorState title="Could not load the ledger" onRetry={() => ledger.refetch()}>
            {errorMessage(ledger.error)}
          </ErrorState>
        </Panel>
      ) : (
        <>
          <SummaryTiles summary={ledger.data.summary} />
          <Panel aria-busy={ledger.isFetching}>
            <PanelHeader>
              <h2>Entries</h2>
            </PanelHeader>
            <PanelBody className="flex flex-wrap gap-[10px] border-b border-line">
              <Field label="Account" className="min-w-[160px] flex-1">
                <Select
                  value={account}
                  onChange={(event) => {
                    setAccount(event.target.value as LedgerAccount | '');
                    setPage(1);
                  }}
                >
                  <option value="">All accounts</option>
                  {LEDGER_ACCOUNTS.map((value) => (
                    <option key={value} value={value}>
                      {ACCOUNT_LABEL[value]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Entry" className="min-w-[160px] flex-1">
                <Select
                  value={type}
                  onChange={(event) => {
                    setType(event.target.value as LedgerEntryType | '');
                    setPage(1);
                  }}
                >
                  <option value="">All entries</option>
                  {LEDGER_ENTRY_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {LEDGER_TYPE_LABEL[value]}
                    </option>
                  ))}
                </Select>
              </Field>
            </PanelBody>
            {ledger.data.items.length === 0 ? (
              <EmptyState title="No entries.">
                {account || type ? 'Nothing matches these filters.' : 'Entries appear when the first booking is paid.'}
              </EmptyState>
            ) : (
              <>
                <Table>
                  <thead>
                    <tr>
                      <Th>Date</Th>
                      <Th>Booking</Th>
                      <Th>Entry</Th>
                      <Th>Account</Th>
                      <Th num>Amount</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.data.items.map((entry) => {
                      const amount = signedAmount(entry);
                      return (
                        <tr key={entry.id}>
                          <Td className="whitespace-nowrap">{formatDate(entry.createdAt)}</Td>
                          <Td>
                            {entry.booking ? (
                              <Link href={`/bookings/${entry.booking.id}`} className="font-medium">
                                {entry.booking.code}
                              </Link>
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </Td>
                          <Td className="min-w-[160px]">
                            {LEDGER_TYPE_LABEL[entry.type]}
                            {entry.labName ? <div className="text-[13px] text-muted">{entry.labName}</div> : null}
                          </Td>
                          <Td className="text-[13px] whitespace-nowrap text-muted">{ACCOUNT_LABEL[entry.account]}</Td>
                          <Td num className={cx('font-medium whitespace-nowrap', amount < 0 ? 'text-bad' : 'text-good')}>
                            {formatINR(amount, { signed: true })}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
                <Pager page={ledger.data.page} pageSize={ADMIN_PAGE_SIZE} total={ledger.data.total} onPage={setPage} />
              </>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
