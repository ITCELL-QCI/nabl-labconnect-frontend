'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { LabBankAccount } from '@/contract';
import {
  Banner,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  FieldGrid,
  FormError,
  Input,
  KeyValue,
  Loading,
  Modal,
  Panel,
  PanelBody,
  PanelHeader,
  useToast,
} from '@/components/ui';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatDate } from '@/lib/format';
import { BANK_ACCOUNT_FIELDS, bankAccountResolver } from './forms';
import { useLabBankAccount, useSetLabBankAccount } from './hooks';

function BankAccountModal({ current, onClose }: { current: LabBankAccount | null; onClose: () => void }) {
  const { toast } = useToast();
  const setBankAccount = useSetLabBankAccount();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: bankAccountResolver,
    defaultValues: { holderName: current?.holderName ?? '', accountNo: '', ifsc: current?.ifsc ?? '' },
  });

  const submit = handleSubmit((body) => {
    setFormError(null);
    setBankAccount.mutate(body, {
      onSuccess: () => {
        toast('Bank account saved. Lab Connect will verify it.');
        onClose();
      },
      onError: (error) => setFormError(applyApiError(error, setError, BANK_ACCOUNT_FIELDS)),
    });
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={current ? 'Replace bank account' : 'Add bank account'}
      footer={
        <>
          <Button onClick={onClose} disabled={setBankAccount.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={setBankAccount.isPending}>
            {setBankAccount.isPending ? 'Saving…' : 'Save bank account'}
          </Button>
        </>
      }
    >
      {current?.verified ? (
        <Banner tone="warn" title="This account is verified.">
          A new account has to be verified by Lab Connect again before the next payout.
        </Banner>
      ) : null}
      <FieldGrid>
        <Field label="Account holder name" className="col-span-full" error={errors.holderName?.message}>
          <Input autoComplete="off" {...register('holderName')} />
        </Field>
        <Field label="Account number" hint="9 to 18 digits." error={errors.accountNo?.message}>
          <Input inputMode="numeric" autoComplete="off" {...register('accountNo')} />
        </Field>
        <Field label="IFSC" hint="11 characters." error={errors.ifsc?.message}>
          <Input className="uppercase" autoCapitalize="characters" maxLength={11} autoComplete="off" {...register('ifsc')} />
        </Field>
      </FieldGrid>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The payout bank account, masked, with its verified state. */
export function BankAccountPanel() {
  const query = useLabBankAccount();
  const [editing, setEditing] = useState(false);
  const account = query.data?.bankAccount ?? null;

  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Bank account</h2>
        {account ? (
          <>
            {account.verified ? <Chip tone="good">Verified</Chip> : <Chip tone="warn">Waiting for verification</Chip>}
            <Button size="sm" onClick={() => setEditing(true)}>
              Replace
            </Button>
          </>
        ) : null}
      </PanelHeader>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <ErrorState title="Could not load your bank account" onRetry={() => query.refetch()}>
          {errorMessage(query.error)}
        </ErrorState>
      ) : account ? (
        <PanelBody>
          <KeyValue
            className="my-0"
            items={[
              { label: 'Account holder', value: account.holderName },
              { label: 'Account number', value: account.accountNoMasked },
              { label: 'IFSC', value: account.ifsc },
              { label: 'Last changed', value: formatDate(account.updatedAt) },
            ]}
          />
          <p className="mt-3 text-[13px] text-muted">
            {account.verified
              ? 'Payouts go to this account.'
              : 'Lab Connect checks the account before the first payout. You can take bookings in the meantime; payouts start once it is verified.'}
          </p>
        </PanelBody>
      ) : (
        <EmptyState
          title="No bank account yet"
          action={
            <Button variant="primary" onClick={() => setEditing(true)}>
              Add bank account
            </Button>
          }
        >
          Add the account your payouts should go to. Lab Connect verifies it before the first payout.
        </EmptyState>
      )}
      {editing ? <BankAccountModal current={account} onClose={() => setEditing(false)} /> : null}
    </Panel>
  );
}
