'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { LabBalance, LabBankAccount } from '@/contract';
import {
  Button,
  ButtonLink,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  FilterChip,
  FilterRow,
  FormError,
  Input,
  KeyValue,
  Loading,
  Modal,
  PageHeader,
  Pager,
  Panel,
  PanelBody,
  PanelHeader,
  Stat,
  StatGrid,
  Table,
  Td,
  Th,
  useToast,
} from '@/components/ui';
import { useLabBankAccount } from '@/features/lab-profile/hooks';
import { cx } from '@/lib/cx';
import { applyApiErrorWithCodes, errorMessage } from '@/lib/forms';
import { formatDate, formatDateTime, formatINR } from '@/lib/format';
import {
  LAB_ACCOUNT_LABEL,
  LEDGER_TYPE_LABEL,
  PAYOUT_STATUS,
  disburseDefaults,
  disburseResolver,
  disburseState,
  signedAmount,
} from './disburse';
import { LAB_MONEY_PAGE_SIZE, useDisburse, useLabBalance, useLabLedger, useLabPayouts } from './hooks';

function DisburseDialog({
  balance,
  account,
  onClose,
}: {
  balance: LabBalance;
  account: LabBankAccount | null;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const disburse = useDisburse();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: disburseResolver(balance.availablePaise), defaultValues: disburseDefaults(balance.availablePaise) });

  const submit = handleSubmit((body) => {
    setFormError(null);
    disburse.mutate(body, {
      onSuccess: (payout) => {
        toast(`Payout of ${formatINR(payout.amountPaise)} sent to your bank`);
        onClose();
      },
      onError: (error) =>
        setFormError(applyApiErrorWithCodes(error, setError, ['amountPaise'], { INSUFFICIENT_BALANCE: 'amountPaise' })),
    });
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title="Disburse to your bank"
      footer={
        <>
          <Button onClick={onClose} disabled={disburse.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={disburse.isPending}>
            {disburse.isPending ? 'Sending…' : 'Disburse'}
          </Button>
        </>
      }
    >
      <KeyValue
        className="mt-0"
        items={[
          { label: 'Available', value: <b>{formatINR(balance.availablePaise)}</b> },
          account && { label: 'Bank account', value: `${account.holderName}, ${account.accountNoMasked} · ${account.ifsc}` },
        ]}
      />
      <Field label="Amount (₹)" hint={`Up to ${formatINR(balance.availablePaise)}.`} error={errors.amountPaise?.message}>
        <Input inputMode="decimal" autoComplete="off" {...register('amountPaise')} />
      </Field>
      <p className="mt-3 text-[13px] text-muted">
        The amount leaves your available balance now and reaches the account in one to two working days.
      </p>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

function BalancePanel({ balance }: { balance: LabBalance }) {
  const [open, setOpen] = useState(false);
  const account = useLabBankAccount();
  const state = disburseState(balance);
  const bank = account.data?.bankAccount ?? null;
  return (
    <>
      <StatGrid>
        <Stat value={formatINR(balance.pendingPaise)} label="Pending: held until the report is released" />
        <Stat value={formatINR(balance.availablePaise)} label="Available to disburse" />
        <Stat value={formatINR(balance.paidOutPaise)} label="Paid to your bank" />
      </StatGrid>
      <Panel>
        <PanelBody className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="min-w-0 flex-1 basis-[280px]">
            <h2>Disburse</h2>
            <p className="mt-1 text-[14px] text-muted">
              {bank ? (
                <>
                  To {bank.holderName}, {bank.accountNoMasked} · {bank.ifsc}{' '}
                  {bank.verified ? <Chip tone="good">Verified</Chip> : <Chip tone="warn">Not verified</Chip>}
                </>
              ) : account.isPending ? (
                'Loading your bank account…'
              ) : (
                'No bank account yet.'
              )}
            </p>
            {state.reason ? (
              <p id="disburse-reason" className="mt-2 text-[14px] text-warn">
                {state.reason}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            {!balance.bankAccountVerified ? (
              <ButtonLink href="/lab/profile" size="md">
                Open Lab profile
              </ButtonLink>
            ) : null}
            <Button
              variant="primary"
              disabled={!state.enabled}
              aria-describedby={state.reason ? 'disburse-reason' : undefined}
              onClick={() => setOpen(true)}
            >
              Disburse {balance.availablePaise > 0 ? formatINR(balance.availablePaise) : ''}
            </Button>
          </div>
        </PanelBody>
      </Panel>
      {open ? <DisburseDialog balance={balance} account={bank} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function PayoutHistory() {
  const [page, setPage] = useState(1);
  const payouts = useLabPayouts({ page, pageSize: LAB_MONEY_PAGE_SIZE });
  return (
    <Panel aria-busy={payouts.isFetching}>
      <PanelHeader>
        <h2>Payout history</h2>
      </PanelHeader>
      {payouts.isPending ? (
        <Loading />
      ) : payouts.isError ? (
        <ErrorState title="Could not load the payouts" onRetry={() => payouts.refetch()}>
          {errorMessage(payouts.error)}
        </ErrorState>
      ) : payouts.data.items.length === 0 ? (
        <EmptyState title="No payouts yet.">Payouts you disburse appear here with the bank’s reference.</EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Requested</Th>
                <Th>Status and bank reference</Th>
                <Th num>Amount</Th>
              </tr>
            </thead>
            <tbody>
              {payouts.data.items.map((payout) => (
                <tr key={payout.id}>
                  <Td className="whitespace-nowrap">{formatDateTime(payout.requestedAt)}</Td>
                  <Td>
                    <Chip tone={PAYOUT_STATUS[payout.status].tone}>{PAYOUT_STATUS[payout.status].label}</Chip>
                    {payout.bankRef ? <div className="mt-1 text-[13px] break-all text-muted">{payout.bankRef}</div> : null}
                  </Td>
                  <Td num className="font-medium whitespace-nowrap">
                    {formatINR(payout.amountPaise)}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={payouts.data.page} pageSize={LAB_MONEY_PAGE_SIZE} total={payouts.data.total} onPage={setPage} />
        </>
      )}
    </Panel>
  );
}

const ACCOUNT_CHOICES = [
  { value: undefined, label: 'All' },
  { value: 'lab_pending', label: 'Pending' },
  { value: 'lab_available', label: 'Available' },
] as const;

function LedgerList() {
  const [page, setPage] = useState(1);
  const [account, setAccount] = useState<'lab_pending' | 'lab_available' | undefined>(undefined);
  const ledger = useLabLedger({ page, pageSize: LAB_MONEY_PAGE_SIZE, account });
  return (
    <>
      <h2 className="mt-6 mb-[10px]">Ledger</h2>
      <FilterRow role="group" aria-label="Account">
        {ACCOUNT_CHOICES.map((choice) => (
          <FilterChip
            key={choice.label}
            on={account === choice.value}
            onClick={() => {
              setAccount(choice.value);
              setPage(1);
            }}
          >
            {choice.label}
          </FilterChip>
        ))}
      </FilterRow>
      <Panel aria-busy={ledger.isFetching}>
        {ledger.isPending ? (
          <Loading />
        ) : ledger.isError ? (
          <ErrorState title="Could not load the ledger" onRetry={() => ledger.refetch()}>
            {errorMessage(ledger.error)}
          </ErrorState>
        ) : ledger.data.items.length === 0 ? (
          <EmptyState title="No entries yet.">Each paid booking, released report, refund and payout adds a line here.</EmptyState>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Date</Th>
                  <Th>Booking</Th>
                  <Th>Entry</Th>
                  <Th num>Amount</Th>
                </tr>
              </thead>
              <tbody>
                {ledger.data.items.map((entry) => {
                  const amount = signedAmount(entry);
                  return (
                    <tr key={entry.id}>
                      <Td className="whitespace-nowrap">{formatDate(entry.createdAt)}</Td>
                      <Td className="whitespace-nowrap">
                        {entry.booking ? (
                          <Link href={`/bookings/${entry.booking.id}`} className="font-medium">
                            {entry.booking.code}
                          </Link>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </Td>
                      <Td>
                        {LEDGER_TYPE_LABEL[entry.type]}
                        <div className="text-[13px] text-muted">{LAB_ACCOUNT_LABEL[entry.account]}</div>
                      </Td>
                      <Td num className={cx('font-medium whitespace-nowrap', amount < 0 ? 'text-bad' : 'text-good')}>
                        {formatINR(amount, { signed: true })}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pager page={ledger.data.page} pageSize={LAB_MONEY_PAGE_SIZE} total={ledger.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}

/** Lab: Payouts. Balances, the Disburse button, payout history and the lab's ledger. */
export function PayoutsView() {
  const balance = useLabBalance();
  return (
    <>
      <PageHeader
        title="Payouts"
        sub="Your share of each paid booking is held until you release its report, then becomes available. Disburse it to your verified bank account whenever you like."
      />
      {balance.isPending ? (
        <Panel>
          <Loading />
        </Panel>
      ) : balance.isError ? (
        <Panel>
          <ErrorState title="Could not load your balance" onRetry={() => balance.refetch()}>
            {errorMessage(balance.error)}
          </ErrorState>
        </Panel>
      ) : (
        <BalancePanel balance={balance.data} />
      )}
      <PayoutHistory />
      <LedgerList />
    </>
  );
}
