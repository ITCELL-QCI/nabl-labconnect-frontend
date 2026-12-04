'use client';

import { useParams } from 'next/navigation';
import {
  Banner,
  ButtonLink,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  KeyValue,
  Loading,
  PageHeader,
  Panel,
  PanelBody,
  PanelHeader,
  TwoColumn,
} from '@/components/ui';
import { BankVerificationPanel } from '@/features/admin-labs/BankVerificationPanel';
import { FileRow } from '@/features/files/FileRow';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatDateTime } from '@/lib/format';
import { useLabApplication } from './hooks';
import { ReviewActions } from './ReviewActions';
import { APPLICATION_STATUS } from './status';

const BACK = (
  <ButtonLink href="/admin/applications" variant="link" size="sm" className="mb-3">
    <Icon name="back" size={16} /> All applications
  </ButtonLink>
);

/** One application: what the lab typed, the files it uploaded, and the review. */
export function ApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const query = useLabApplication(id);

  if (query.isPending) return <Loading />;
  if (query.isError) {
    const missing = isApiError(query.error) && (query.error.status === 404 || query.error.status === 400);
    return (
      <>
        {BACK}
        <Panel>
          {missing ? (
            <EmptyState title="Application not found">It may have been opened from an old link.</EmptyState>
          ) : (
            <ErrorState title="Could not load the application" onRetry={() => query.refetch()}>
              {errorMessage(query.error)}
            </ErrorState>
          )}
        </Panel>
      </>
    );
  }

  const application = query.data;
  const status = APPLICATION_STATUS[application.status];

  return (
    <>
      {BACK}
      <PageHeader
        title={application.labName}
        sub={`Applied ${formatDateTime(application.createdAt)}`}
        actions={<ReviewActions application={application} size="md" />}
      >
        <div className="mt-2">
          <Chip tone={status.tone}>{status.label}</Chip>
        </div>
      </PageHeader>

      {application.status === 'approved' ? (
        <Banner tone="good" title="Approved.">
          The lab was created and {application.email} was sent an onboarding email with a link to sign in. Verify its payout bank account
          below once the lab has added one.
        </Banner>
      ) : null}
      {application.status === 'rejected' ? (
        <Banner tone="bad" title="Rejected.">
          The applicant was told by email.
        </Banner>
      ) : null}

      <TwoColumn>
        <Panel>
          <PanelHeader>
            <h2>Lab details</h2>
          </PanelHeader>
          <PanelBody>
            <KeyValue
              className="my-0"
              items={[
                { label: 'Lab name', value: application.labName },
                { label: 'NABL certificate', value: application.nablCertNo },
                { label: 'Valid', value: `${formatDate(application.validFrom)} to ${formatDate(application.validTo)}` },
                { label: 'Address', value: `${application.address}, ${application.city} ${application.pincode}` },
                { label: 'GSTIN', value: application.gstin },
                { label: 'Contact person', value: application.contactName },
                { label: 'Email', value: application.email },
                { label: 'Phone', value: application.phone },
              ]}
            />
          </PanelBody>
        </Panel>

        <div className="grid gap-4">
          <Panel>
            <PanelHeader>
              <h2>Uploaded files</h2>
            </PanelHeader>
            <PanelBody className="grid gap-2">
              {application.applicationForm ? (
                <FileRow file={application.applicationForm} label="Application form" />
              ) : (
                <p className="text-[14px] text-muted">No application form was attached.</p>
              )}
              {application.documents.map((file) => (
                <FileRow key={file.id} file={file} label="Supporting document" />
              ))}
              {application.documents.length === 0 ? (
                <p className="text-[13px] text-muted">No supporting documents.</p>
              ) : null}
            </PanelBody>
          </Panel>

          <Panel className="mt-0!">
            <PanelHeader>
              <h2>Review</h2>
            </PanelHeader>
            <PanelBody>
              {application.status === 'pending' ? (
                <p className="text-[14px] text-muted">
                  Open the files, check the certificate number and validity against NABL, then approve or reject.
                </p>
              ) : (
                <KeyValue
                  className="my-0"
                  items={[
                    { label: 'Decision', value: status.label },
                    { label: 'By', value: application.reviewedByName ?? '—' },
                    { label: 'On', value: formatDateTime(application.reviewedAt) },
                    { label: 'Note', value: application.reviewNote ?? '—' },
                  ]}
                />
              )}
            </PanelBody>
          </Panel>

          {application.status === 'approved' && application.labSiteId ? (
            <BankVerificationPanel
              labSiteId={application.labSiteId}
              labName={application.labName}
              nablCertNo={application.nablCertNo}
            />
          ) : null}
        </div>
      </TwoColumn>
    </>
  );
}
