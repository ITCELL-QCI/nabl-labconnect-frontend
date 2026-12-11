'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import type { AdminLab, BookabilityIssue } from '@/contract';
import { CertChip } from '@/components/lab';
import {
  Button,
  Banner,
  Chip,
  EmptyState,
  ErrorState,
  Field,
  FormError,
  Input,
  KeyValue,
  Loading,
  Modal,
  Pager,
  Panel,
  PanelHeader,
  Table,
  Td,
  Textarea,
  Th,
  useToast,
} from '@/components/ui';
import { suspendResolver } from '@/features/admin/forms';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatDate, plural } from '@/lib/format';
import { ADMIN_LABS_PAGE_SIZE, useAdminLabs, useGrantLabExtension, useLabAccreditation, useVerifyLabBankAccount } from './hooks';

const ISSUE_LABEL: Record<BookabilityIssue, string> = {
  no_priced_test: 'No priced test',
  certificate_expired: 'Certificate expired',
  accreditation_not_active: 'Accreditation not active',
  not_accepting_bookings: 'Paused by lab',
};

function VerifyBankModal({ lab, onClose }: { lab: AdminLab; onClose: () => void }) {
  const { toast } = useToast();
  const verify = useVerifyLabBankAccount();
  const account = lab.bankAccount;
  if (!account) return null;
  const marking = !account.verified;
  return (
    <Modal
      open
      onClose={onClose}
      title={marking ? 'Mark this bank account verified?' : 'Remove the verified mark?'}
      footer={
        <>
          <Button onClick={onClose} disabled={verify.isPending}>
            Cancel
          </Button>
          <Button
            variant={marking ? 'primary' : 'danger'}
            disabled={verify.isPending}
            onClick={() =>
              verify.mutate(
                { id: lab.id, verified: marking },
                {
                  onSuccess: () => {
                    toast(marking ? `Bank account of ${lab.name} verified` : `Verified mark removed for ${lab.name}`);
                    onClose();
                  },
                },
              )
            }
          >
            {verify.isPending ? 'Saving…' : marking ? 'Mark verified' : 'Remove mark'}
          </Button>
        </>
      }
    >
      <p className="text-[14px] text-muted">
        {marking
          ? 'Confirm you have checked these details with the lab. Payouts to the lab are possible once the account is verified.'
          : 'The lab will not be able to take a payout until the account is verified again.'}
      </p>
      <KeyValue
        items={[
          { label: 'Lab', value: lab.name },
          { label: 'Account holder', value: account.holderName },
          { label: 'Account number', value: account.accountNoMasked },
          { label: 'IFSC', value: account.ifsc },
        ]}
      />
      <FormError>{verify.isError ? errorMessage(verify.error) : null}</FormError>
    </Modal>
  );
}

/** Suspending explains what happens to the lab's open bookings before it is done. */
function SuspendLabModal({ lab, onClose }: { lab: AdminLab; onClose: () => void }) {
  const { toast } = useToast();
  const change = useLabAccreditation();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: suspendResolver, defaultValues: { reason: '' } });
  const open = lab.openBookingCount;

  const submit = handleSubmit(({ reason }) => {
    setFormError(null);
    change.mutate(
      { id: lab.id, action: 'suspend', reason },
      {
        onSuccess: () => {
          toast(`${lab.name} suspended.${open ? ` ${plural(open, 'open booking')} updated.` : ''}`);
          onClose();
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['reason'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Suspend ${lab.name}?`}
      footer={
        <>
          <Button onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="danger" disabled={change.isPending}>
            {change.isPending ? 'Suspending…' : 'Suspend lab'}
          </Button>
        </>
      }
    >
      <Banner tone="warn" title="What happens:">
        <ul className="mt-1 list-disc pl-5">
          <li>The lab’s accreditation shows as suspended and buyers can no longer book it.</li>
          {open ? (
            <li>
              Its {plural(open, 'open booking')} change at once:
              <ul className="mt-1 list-[circle] pl-5">
                <li>Requests still waiting on the lab or on a buyer’s answer are rejected; buyers are told to choose another lab.</li>
                <li>Accepted bookings that are not paid yet are cancelled. Nothing is refunded because nothing was paid.</li>
                <li>
                  Paid bookings without a released report get the “Lab accreditation changed” flag and appear among your
                  exceptions. The buyer may continue without the NABL mark or ask you to cancel with a full refund.
                </li>
                <li>Released reports, disputes and closed bookings are not touched.</li>
              </ul>
            </li>
          ) : (
            <li>It has no open bookings, so nothing else changes.</li>
          )}
          <li>Restoring the lab later makes it bookable again; it does not clear flags or bring back rejected requests.</li>
        </ul>
      </Banner>
      <Field label="Reason" hint="Recorded in the audit log." error={errors.reason?.message}>
        <Textarea placeholder="NABL suspended the certificate on 2 Dec 2026." {...register('reason')} />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

function RestoreLabModal({ lab, onClose }: { lab: AdminLab; onClose: () => void }) {
  const { toast } = useToast();
  const change = useLabAccreditation();
  return (
    <Modal
      open
      onClose={onClose}
      title={`Restore ${lab.name}?`}
      footer={
        <>
          <Button onClick={onClose} disabled={change.isPending}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={change.isPending}
            onClick={() =>
              change.mutate(
                { id: lab.id, action: 'restore' },
                {
                  onSuccess: () => {
                    toast(`${lab.name} restored`);
                    onClose();
                  },
                },
              )
            }
          >
            {change.isPending ? 'Restoring…' : 'Restore lab'}
          </Button>
        </>
      }
    >
      <p className="text-[14px]">
        The accreditation becomes active again and buyers can book the lab, unless something else blocks it (an expired
        certificate, no priced test, or the lab has paused bookings). Flags on its bookings stay until you clear them, and
        requests rejected by the suspension stay rejected.
      </p>
      <FormError>{change.isError ? errorMessage(change.error) : null}</FormError>
    </Modal>
  );
}

/** Grant, update or clear an accreditation extension so a lab stays bookable past its certificate expiry (NABL §2). */
function GrantExtensionModal({ lab, onClose }: { lab: AdminLab; onClose: () => void }) {
  const { toast } = useToast();
  const grant = useGrantLabExtension();
  const has = lab.extensionValidTo !== null;
  const [validTo, setValidTo] = useState(lab.extensionValidTo ?? '');
  const [note, setNote] = useState(lab.extensionNote ?? '');
  const [formError, setFormError] = useState<string | null>(null);

  const save = (next: { validTo: string | null; note: string | null }, done: string) => {
    setFormError(null);
    grant.mutate(
      { id: lab.id, ...next },
      {
        onSuccess: () => {
          toast(done);
          onClose();
        },
        onError: (error) => setFormError(errorMessage(error)),
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        save({ validTo: validTo || null, note: note.trim() || null }, `Extension saved for ${lab.name}`);
      }}
      title={`Accreditation extension — ${lab.name}`}
      footer={
        <>
          <Button onClick={onClose} disabled={grant.isPending}>
            Cancel
          </Button>
          {has ? (
            <Button
              variant="danger"
              disabled={grant.isPending}
              onClick={() => save({ validTo: null, note: null }, `Extension cleared for ${lab.name}`)}
            >
              Clear extension
            </Button>
          ) : null}
          <Button type="submit" variant="primary" disabled={grant.isPending || !validTo}>
            {grant.isPending ? 'Saving…' : has ? 'Update extension' : 'Grant extension'}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-[14px] text-muted">
        The lab’s NABL certificate expires on {formatDate(lab.validTo)}. An approved extension keeps the lab listed and
        bookable until the date you set, which must be after the certificate expiry.
      </p>
      <Field label="Extension valid until" hint="Must be after the certificate expiry date.">
        <Input type="date" value={validTo} min={lab.validTo} onChange={(event) => setValidTo(event.target.value)} />
      </Field>
      <Field label="Note" hint="Recorded with the extension, e.g. the NABL extension letter reference.">
        <Textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="NABL extension letter ref …" />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** Every lab with its accreditation, whether buyers can book it, and its payout bank account to verify. */
export function LabsTable() {
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [verifying, setVerifying] = useState<AdminLab | null>(null);
  const [changing, setChanging] = useState<{ lab: AdminLab; action: 'suspend' | 'restore' } | null>(null);
  const [extending, setExtending] = useState<AdminLab | null>(null);
  const labs = useAdminLabs(q, page);

  // Search as the admin types, after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  return (
    <Panel aria-busy={labs.isFetching}>
      <PanelHeader>
        <h2 className="flex-1">Labs</h2>
        <Input
          type="search"
          aria-label="Search labs"
          placeholder="Name, city or certificate number"
          className="h-9 max-w-[280px]"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </PanelHeader>
      {labs.isPending ? (
        <Loading />
      ) : labs.isError ? (
        <ErrorState title="Could not load the labs" onRetry={() => labs.refetch()}>
          {errorMessage(labs.error)}
        </ErrorState>
      ) : labs.data.items.length === 0 ? (
        <EmptyState title={q ? 'No lab matches' : 'No labs yet'}>
          {q ? 'Try a shorter name, a city or the certificate number.' : 'Labs appear here once an application is approved.'}
        </EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Lab</Th>
                <Th>City</Th>
                <Th>NABL</Th>
                <Th>On Lab Connect</Th>
                <Th>Bank account</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {labs.data.items.map((lab) => (
                <tr key={lab.id}>
                  <Td className="min-w-[180px]">
                    {lab.name}
                    <div className="text-[13px] text-muted">
                      {lab.contactName} · {lab.contactEmail}
                    </div>
                  </Td>
                  <Td>{lab.city}</Td>
                  <Td>
                    <CertChip lab={lab} />
                  </Td>
                  <Td>
                    {lab.bookable ? (
                      'Bookable'
                    ) : (
                      <>
                        Not bookable
                        <div className="text-[13px] text-muted">
                          {lab.bookabilityIssues.map((issue) => ISSUE_LABEL[issue] ?? issue).join(', ')}
                        </div>
                      </>
                    )}
                    <div className="text-[13px] text-muted">{plural(lab.openBookingCount, 'open booking')}</div>
                  </Td>
                  <Td>
                    {lab.bankAccount ? (
                      <>
                        {lab.bankAccount.verified ? <Chip tone="good">Verified</Chip> : <Chip tone="warn">Not verified</Chip>}
                        <div className="mt-1 text-[13px] text-muted">
                          {lab.bankAccount.accountNoMasked} · {lab.bankAccount.ifsc}
                        </div>
                        <Button
                          size="sm"
                          variant={lab.bankAccount.verified ? 'link' : 'primary'}
                          className="mt-2"
                          aria-label={`${lab.bankAccount.verified ? 'Remove verified mark for' : 'Verify bank account of'} ${lab.name}`}
                          onClick={() => setVerifying(lab)}
                        >
                          {lab.bankAccount.verified ? 'Remove mark' : 'Verify'}
                        </Button>
                      </>
                    ) : (
                      <span className="text-muted">Not added</span>
                    )}
                  </Td>
                  <Td num>
                    <div className="flex justify-end gap-2">
                      {lab.accreditationStatus === 'active' ? (
                        <Button size="sm" aria-label={`Accreditation extension for ${lab.name}`} onClick={() => setExtending(lab)}>
                          {lab.extensionValidTo ? 'Extension' : 'Extend'}
                        </Button>
                      ) : null}
                      {lab.accreditationStatus === 'suspended' ? (
                        <Button size="sm" aria-label={`Restore ${lab.name}`} onClick={() => setChanging({ lab, action: 'restore' })}>
                          Restore
                        </Button>
                      ) : lab.accreditationStatus === 'active' ? (
                        <Button
                          size="sm"
                          variant="danger"
                          aria-label={`Suspend ${lab.name}`}
                          onClick={() => setChanging({ lab, action: 'suspend' })}
                        >
                          Suspend
                        </Button>
                      ) : null}
                    </div>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager page={labs.data.page} pageSize={ADMIN_LABS_PAGE_SIZE} total={labs.data.total} onPage={setPage} />
        </>
      )}
      {verifying ? <VerifyBankModal lab={verifying} onClose={() => setVerifying(null)} /> : null}
      {changing?.action === 'suspend' ? <SuspendLabModal lab={changing.lab} onClose={() => setChanging(null)} /> : null}
      {changing?.action === 'restore' ? <RestoreLabModal lab={changing.lab} onClose={() => setChanging(null)} /> : null}
      {extending ? <GrantExtensionModal lab={extending} onClose={() => setExtending(null)} /> : null}
    </Panel>
  );
}
