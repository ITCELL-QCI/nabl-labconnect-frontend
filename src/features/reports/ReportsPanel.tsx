'use client';

import type { BookingDetail, Report, Role, Sample } from '@/contract';
import { Button, Chip, EmptyState, Icon, Panel, PanelBody, PanelHeader } from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { groupReports, reportCoverage, reportSampleLabel } from './coverage';
import { REPORT_STATUS_CHIP, reportFileLine } from './ReportDialogs';
import { OpenButtons } from '@/features/files/OpenButtons';
import { useOpenReport } from './hooks';

export const REPORTS_PANEL_ID = 'reports';

function liveLinks(report: Report, now: number): number {
  return (report.shareLinks ?? []).filter((link) => !link.revokedAt && Date.parse(link.expiresAt) > now).length;
}

function ReportRow({
  report,
  samples,
  canDownload,
  onShare,
}: {
  report: Report;
  samples: readonly Sample[];
  canDownload: boolean;
  onShare?: (report: Report) => void;
}) {
  const { open, isOpening } = useOpenReport();
  const now = useNow();
  const status = REPORT_STATUS_CHIP[report.status];
  const superseded = report.status === 'superseded';
  const links = liveLinks(report, now);
  return (
    <div className={superseded ? 'border-t border-dashed border-line py-3 opacity-75' : 'border-t border-line py-3 first:border-t-0'}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className={superseded ? 'font-medium line-through' : 'font-semibold'}>{report.ulr}</span>
        {report.reportNumber ? <span className="text-[13px] text-muted">Report no. {report.reportNumber}</span> : null}
        <Chip>v{report.version}</Chip>
        <Chip tone={status.tone}>{status.label}</Chip>
        <span className="text-[13px] text-muted">{reportSampleLabel(report, samples)}</span>
        <span className="flex-1" />
        {canDownload ? (
          <OpenButtons
            name={`report ${report.ulr}`}
            onOpen={(mode) => void open(report.id, mode)}
            busy={(mode) => isOpening(report.id, mode)}
          />
        ) : null}
        {onShare && report.status === 'released' ? (
          <Button size="sm" onClick={() => onShare(report)}>
            <Icon name="link" size={16} /> Share{links ? ` (${links})` : ''}
          </Button>
        ) : null}
      </div>
      <p className="mt-1 text-[13px] text-muted">
        {report.releasedAt
          ? `Released ${formatDateTime(report.releasedAt)}${report.releasedByName ? ` by ${report.releasedByName}` : ''}`
          : `Uploaded ${formatDateTime(report.uploadedAt)}`}
        {` · ${reportFileLine(report)}`}
      </p>
      {report.amendmentReason ? <p className="mt-1 text-[13px]">Amended: {report.amendmentReason}</p> : null}
      {superseded ? <p className="mt-1 text-[13px] text-bad">Replaced by a later version. Use the current one.</p> : null}
    </div>
  );
}

/**
 * The booking's reports: every PDF with its versions, newest first; the superseded ones are
 * struck through. The buyer shares a released report from here; the lab opens "Upload report".
 */
export function ReportsPanel({
  booking,
  role,
  onUpload,
  onShare,
}: {
  booking: BookingDetail;
  role: Role;
  onUpload?: () => void;
  onShare?: (report: Report) => void;
}) {
  const groups = groupReports(booking.reports);
  const allowed = new Set(booking.allowedActions);
  // The buyer never receives drafts; the lab and the admin may open theirs before release.
  const canDownload = (report: Report) => role !== 'buyer' || (allowed.has('download_report') && report.status !== 'draft');
  const coverage = reportCoverage(booking.samples, booking.reports);
  const uploading = role === 'lab' && allowed.has('upload_report');

  return (
    <Panel id={REPORTS_PANEL_ID} className="scroll-mt-20">
      <PanelHeader>
        <h2 className="flex-1">Reports</h2>
        {uploading && onUpload ? (
          <Button size="sm" variant="primary" onClick={onUpload}>
            <Icon name="upload" size={16} /> Upload report
          </Button>
        ) : null}
      </PanelHeader>
      {groups.length === 0 ? (
        <EmptyState title="No report yet." className="py-6">
          {uploading
            ? 'Upload each sample’s signed PDF with its ULR, then release it.'
            : booking.deadlines.reportDueDate
              ? `The lab’s report is expected by ${formatDate(booking.deadlines.reportDueDate)}.`
              : 'The report appears here once the lab releases it.'}
        </EmptyState>
      ) : (
        <PanelBody>
          {uploading && coverage.uncovered.length ? (
            <p className="mb-2 text-[13px] text-warn">
              No report yet: {coverage.uncovered.map((sample) => `${sample.sampleRef} (${sample.name})`).join(', ')}.
            </p>
          ) : null}
          {uploading && coverage.releasable.length ? (
            <p className="mb-2 text-[13px] text-muted">
              Draft ready to release: {coverage.releasable.map((sample) => sample.sampleRef).join(', ')}.
            </p>
          ) : null}
          {groups.map((group) => (
            <div key={group.key} className="border-t border-line first:border-t-0">
              {group.versions.map((report) => (
                <ReportRow key={report.id} report={report} samples={booking.samples} canDownload={canDownload(report)} onShare={onShare} />
              ))}
            </div>
          ))}
        </PanelBody>
      )}
    </Panel>
  );
}
