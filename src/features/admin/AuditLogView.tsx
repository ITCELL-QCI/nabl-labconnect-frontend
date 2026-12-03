'use client';

import { useState, type FormEvent } from 'react';
import {
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  Field,
  Icon,
  Input,
  Loading,
  PageHeader,
  Pager,
  Panel,
  PanelBody,
  Table,
  Td,
  Th,
} from '@/components/ui';
import { ROLE_LABEL } from '@/components/shell';
import { errorMessage } from '@/lib/forms';
import { formatDateTime } from '@/lib/format';
import { auditActionLabel, auditChanges } from './audit';
import { ADMIN_PAGE_SIZE, useAuditLog } from './hooks';

/** Admin: the audit log of admin actions outside bookings, newest first. */
export function AuditLogView() {
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [action, setAction] = useState('');
  const log = useAuditLog({ page, pageSize: ADMIN_PAGE_SIZE, action: action || undefined });

  const apply = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAction(text.trim());
    setPage(1);
  };

  return (
    <>
      <ButtonLink href="/admin/settings" variant="link">
        <Icon name="back" size={16} /> Settings
      </ButtonLink>
      <PageHeader
        className="mt-2"
        title="Audit log"
        sub="Admin actions outside a booking: lab approvals and suspensions, bank account checks, settings changes, refunds. Actions on a booking are in its activity."
      />
      <Panel className="mt-0 mb-[14px]">
        <PanelBody>
          <form role="search" onSubmit={apply} className="flex flex-wrap items-end gap-[10px]">
            <Field label="Action" className="min-w-[200px] flex-1">
              <Input value={text} placeholder="lab.suspend, settings.update…" onChange={(event) => setText(event.target.value)} />
            </Field>
            <Button type="submit" variant="primary">
              Apply
            </Button>
          </form>
        </PanelBody>
      </Panel>
      <Panel aria-busy={log.isFetching}>
        {log.isPending ? (
          <Loading />
        ) : log.isError ? (
          <ErrorState title="Could not load the audit log" onRetry={() => log.refetch()}>
            {errorMessage(log.error)}
          </ErrorState>
        ) : log.data.items.length === 0 ? (
          <EmptyState title={action ? 'No entries for this action.' : 'Nothing logged yet.'} />
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>When</Th>
                  <Th>Who</Th>
                  <Th>Action</Th>
                  <Th>Changes</Th>
                </tr>
              </thead>
              <tbody>
                {log.data.items.map((entry) => {
                  const changes = auditChanges(entry);
                  return (
                    <tr key={entry.id}>
                      <Td className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</Td>
                      <Td className="min-w-[140px]">
                        {entry.actorName}
                        <div className="text-[13px] text-muted">{ROLE_LABEL[entry.actorRole]}</div>
                      </Td>
                      <Td className="min-w-[180px]">
                        {auditActionLabel(entry.action)}
                        <div className="text-[13px] break-all text-muted">
                          {entry.targetType}
                          {entry.targetId ? ` · ${entry.targetId}` : ''}
                        </div>
                      </Td>
                      <Td className="min-w-[220px] text-[13px]">
                        {changes.length ? (
                          <ul className="m-0 list-none p-0">
                            {changes.map((change) => (
                              <li key={change.field} className="break-words">
                                <span className="text-muted">{change.field}:</span> {change.before} → {change.after}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pager page={log.data.page} pageSize={ADMIN_PAGE_SIZE} total={log.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
