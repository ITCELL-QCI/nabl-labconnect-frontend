'use client';

import { useState } from 'react';
import { LAB_APPLICATION_STATUSES, type LabApplicationStatus } from '@/contract';
import { ButtonLink, Chip, EmptyState, ErrorState, FilterChip, FilterRow, Loading, Pager, Panel, Row } from '@/components/ui';
import { errorMessage } from '@/lib/forms';
import { formatDate, plural } from '@/lib/format';
import { APPLICATIONS_PAGE_SIZE, useLabApplications } from './hooks';
import { ReviewActions } from './ReviewActions';
import { APPLICATION_STATUS } from './status';

type Filter = LabApplicationStatus | 'all';

const FILTER_LABEL: Record<Filter, string> = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', all: 'All' };
const EMPTY_TEXT: Record<Filter, string> = {
  pending: 'No applications are waiting for review.',
  approved: 'No application has been approved yet.',
  rejected: 'No application has been rejected.',
  all: 'Labs apply from the “Join as a lab” page. Their applications appear here.',
};

/** The admin's list of lab applications with a status filter. */
export function ApplicationsList() {
  const [filter, setFilter] = useState<Filter>('pending');
  const [page, setPage] = useState(1);
  const list = useLabApplications(filter === 'all' ? undefined : filter, page);

  return (
    <>
      <FilterRow>
        {([...LAB_APPLICATION_STATUSES, 'all'] as const).map((value) => (
          <FilterChip
            key={value}
            on={filter === value}
            onClick={() => {
              setFilter(value);
              setPage(1);
            }}
          >
            {FILTER_LABEL[value]}
          </FilterChip>
        ))}
      </FilterRow>
      <Panel aria-busy={list.isFetching}>
        {list.isPending ? (
          <Loading />
        ) : list.isError ? (
          <ErrorState title="Could not load the applications" onRetry={() => list.refetch()}>
            {errorMessage(list.error)}
          </ErrorState>
        ) : list.data.items.length === 0 ? (
          <EmptyState title="No applications">{EMPTY_TEXT[filter]}</EmptyState>
        ) : (
          <>
            {list.data.items.map((application) => {
              const status = APPLICATION_STATUS[application.status];
              const files = (application.applicationForm ? 1 : 0) + application.documents.length;
              return (
                <div
                  key={application.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[18px] gap-y-[10px] border-b border-line p-[18px] last:border-b-0 max-[600px]:grid-cols-[minmax(0,1fr)]"
                >
                  <div className="min-w-0">
                    <h3 className="text-[16px]">{application.labName}</h3>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
                      <span>NABL {application.nablCertNo}</span>
                      <span>{application.city}</span>
                      <span>
                        {application.contactName} · {application.email}
                      </span>
                      <span>{plural(files, 'file')}</span>
                      <span>Applied {formatDate(application.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 max-[600px]:items-start">
                    <Chip tone={status.tone}>{status.label}</Chip>
                    <Row className="gap-2">
                      <ButtonLink href={`/admin/applications/${application.id}`} size="sm">
                        {application.status === 'pending' ? 'Review' : 'View'}
                      </ButtonLink>
                      <ReviewActions application={application} />
                    </Row>
                  </div>
                </div>
              );
            })}
            <Pager page={list.data.page} pageSize={APPLICATIONS_PAGE_SIZE} total={list.data.total} onPage={setPage} />
          </>
        )}
      </Panel>
    </>
  );
}
