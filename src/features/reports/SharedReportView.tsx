'use client';

import { useParams } from 'next/navigation';
import { Banner, ButtonLink, buttonClasses, Chip, EmptyState, ErrorState, Icon, KeyValue, Loading, PageHeader, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatDate, formatDateTime } from '@/lib/format';
import { useSharedReport } from './hooks';

/** A report opened from a share link, without signing in. */
export function SharedReportView() {
  const { token } = useParams<{ token: string }>();
  const shared = useSharedReport(token);

  if (shared.isPending) return <Loading />;
  if (shared.isError) {
    const error = shared.error;
    const expired = isApiError(error) && (error.code === 'LINK_EXPIRED' || error.status === 410);
    const missing = isApiError(error) && (error.status === 404 || error.code === 'VALIDATION_FAILED');
    return (
      <>
        <PageHeader title="Shared test report" />
        <Panel>
          {expired ? (
            <EmptyState title="This link has expired or was withdrawn.">
              Ask the person who shared it for a new link, or check the report by its ULR on the verify page.
            </EmptyState>
          ) : missing ? (
            <EmptyState title="Link not found.">Check that you copied the whole link.</EmptyState>
          ) : (
            <ErrorState title="Could not open the report" onRetry={() => shared.refetch()}>
              {errorMessage(error)}
            </ErrorState>
          )}
        </Panel>
      </>
    );
  }

  const report = shared.data;
  const current = report.status === 'released';
  return (
    <>
      <PageHeader title="Shared test report" sub={`${report.lab.name} shared through Lab Connect.`} />
      {current ? null : (
        <Banner tone="warn" title="This version has been replaced.">
          The lab issued version {report.currentVersion}. Ask the person who shared it for the current version.
        </Banner>
      )}
      <Panel>
        <PanelHeader>
          {current ? (
            <Chip tone="good">
              <Icon name="check" size={14} /> Current version
            </Chip>
          ) : (
            <Chip tone="bad">Superseded</Chip>
          )}
        </PanelHeader>
        <PanelBody>
          <KeyValue
            className="my-0"
            items={[
              { label: 'ULR', value: report.ulr },
              ...(report.reportNumber ? [{ label: 'Report number', value: report.reportNumber }] : []),
              { label: 'Issued by', value: `${report.lab.name}, ${report.lab.city} (NABL ${report.lab.nablCertNo})` },
              { label: 'Issued on', value: formatDate(report.releasedAt) },
              { label: 'Version', value: `${report.version} of ${report.currentVersion}` },
              {
                label: 'Sample',
                value: `${report.sample.grade ? `${report.sample.name}, ${report.sample.grade}` : report.sample.name}${report.sample.sampleRef ? ` (sample ${report.sample.sampleRef})` : ''}`,
              },
              { label: 'Document hash', value: <span className="text-[13px] break-all">{report.sha256}</span> },
              { label: 'Link valid until', value: formatDateTime(report.linkExpiresAt) },
            ]}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {report.download.viewUrl ? (
              <a href={report.download.viewUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses('primary')}>
                <Icon name="doc" size={16} /> View PDF
              </a>
            ) : null}
            <a href={report.download.url} className={buttonClasses(report.download.viewUrl ? 'default' : 'primary')}>
              <Icon name="download" size={16} /> Download PDF
            </a>
            <ButtonLink href={`/verify?ulr=${encodeURIComponent(report.ulr)}`}>
              <Icon name="shield" size={16} /> Verify this report
            </ButtonLink>
          </div>
          <p className="mt-3 text-[13px] text-muted">
            The PDF is the lab’s own signed report. Results relate only to the sample tested.
          </p>
        </PanelBody>
      </Panel>
    </>
  );
}
