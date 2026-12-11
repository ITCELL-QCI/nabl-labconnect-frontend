'use client';

import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import type { BookingDetail, Report, ReportStatus, ShareLink, UploadReportBody } from '@/contract';
import {
  Banner,
  Button,
  Checkbox,
  Chip,
  ErrorState,
  Field,
  FieldGrid,
  FileUpload,
  FormError,
  Icon,
  Input,
  Loading,
  Modal,
  Select,
  Textarea,
  useToast,
  type ChipTone,
} from '@/components/ui';
import { useBooking, useBookingAction } from '@/features/booking/hooks';
import { SAMPLE_STATUS_META, samplesText, sampleTitle } from '@/features/booking/labels';
import { applyApiError, applyApiErrorWithCodes, errorMessage } from '@/lib/forms';
import { formatDate, formatDateTime, formatFileSize, plural } from '@/lib/format';
import { useNow } from '@/lib/use-now';
import { canRelease, coverageLabel, currentReleased, releasesBooking, reportCoverage, reportSampleLabel } from './coverage';
import {
  AMEND_REPORT_FIELDS,
  REPORT_ERROR_FIELDS,
  SHARE_LINK_DEFAULTS,
  UPLOAD_REPORT_DEFAULTS,
  UPLOAD_REPORT_FIELDS,
  amendReportResolver,
  shareLinkResolver,
  shareUrl,
  uploadReportResolver,
  type AmendReportFormValues,
  type UploadReportFormValues,
} from './forms';
import { OpenButtons } from '@/features/files/OpenButtons';
import { useAmendReport, useCreateShareLink, useOpenReport, useRevokeShareLink, useUploadReport } from './hooks';

export const REPORT_STATUS_CHIP: Record<ReportStatus, { label: string; tone: ChipTone }> = {
  draft: { label: 'Draft, not released', tone: 'info' },
  released: { label: 'Current', tone: 'good' },
  superseded: { label: 'Superseded', tone: 'bad' },
};

/* ---------- upload and release (lab, in testing) ---------- */

/**
 * Every sample with where it stands and its report. A sample whose draft is ready has a box to
 * choose it for release.
 */
function SampleReportList({
  booking,
  chosen,
  onToggle,
}: {
  booking: BookingDetail;
  chosen: ReadonlySet<string>;
  onToggle?: (sampleId: string) => void;
}) {
  const { open, isOpening } = useOpenReport();
  const coverage = reportCoverage(booking.samples, booking.reports);
  const releasable = new Set(coverage.releasable.map((sample) => sample.id));
  return (
    <div className="mb-4 grid gap-2">
      {coverage.bySample.map(({ sample, report }) => {
        const status = SAMPLE_STATUS_META[sample.status];
        const title = (
          <>
            <b>{sampleTitle(sample)}</b>
            <span className="text-muted">
              {' '}
              · {sample.sampleRef}
              {sample.labSampleId ? ` · Lab Sample ID ${sample.labSampleId}` : ''}
            </span>
          </>
        );
        return (
          <div
            key={sample.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[10px] border border-line px-[14px] py-[10px] text-[14px]"
          >
            <span className="min-w-0 flex-1 basis-[220px]">
              {onToggle && releasable.has(sample.id) ? (
                <Checkbox checked={chosen.has(sample.id)} onChange={() => onToggle(sample.id)}>
                  {title}
                </Checkbox>
              ) : (
                title
              )}
            </span>
            <Chip tone={status.tone}>{status.label}</Chip>
            {report ? (
              <>
                <Chip tone={report.status === 'released' ? 'good' : 'info'}>
                  {report.status === 'released' ? <Icon name="check" size={14} /> : null}{' '}
                  {report.status === 'released' ? 'Released' : 'Draft'} · {report.ulr}
                </Chip>
                <OpenButtons
                  name={`report ${report.ulr}`}
                  onOpen={(mode) => void open(report.id, mode)}
                  busy={(mode) => isOpening(report.id, mode)}
                />
              </>
            ) : sample.status === 'in_testing' ? (
              <Chip tone="warn">No report yet</Chip>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function UploadForm({ booking }: { booking: BookingDetail }) {
  const { toast } = useToast();
  const upload = useUploadReport();
  const [formError, setFormError] = useState<string | null>(null);
  const testing = [...booking.samples].filter((sample) => sample.status === 'in_testing').sort((a, b) => a.seq - b.seq);
  const coverage = reportCoverage(booking.samples, booking.reports);
  const firstSample = (coverage.uncovered[0] ?? testing[0])?.id ?? '';
  const {
    register,
    handleSubmit,
    setError,
    control,
    reset,
    getValues,
    formState: { errors },
  } = useForm<UploadReportFormValues, unknown, Omit<UploadReportBody, 'fileId'>>({
    resolver: uploadReportResolver,
    defaultValues: { ...UPLOAD_REPORT_DEFAULTS, sampleId: firstSample },
  });

  const submit = handleSubmit((body) => {
    setFormError(null);
    upload.mutate(
      { id: booking.id, body, file: getValues('file') as File },
      {
        onSuccess: (updated) => {
          const next = reportCoverage(updated.samples, updated.reports);
          const left = updated.uncoveredSampleIds?.length ?? next.uncovered.length;
          toast(left ? `Draft saved. ${plural(left, 'sample')} still ${left === 1 ? 'needs' : 'need'} a report.` : 'Draft saved. Release it when ready.');
          reset({
            ...UPLOAD_REPORT_DEFAULTS,
            confirmedCode: body.confirmedCode,
            sampleId: next.uncovered[0]?.id ?? body.sampleId,
          });
        },
        onError: (error) => setFormError(applyApiErrorWithCodes(error, setError, UPLOAD_REPORT_FIELDS, REPORT_ERROR_FIELDS)),
      },
    );
  });

  if (testing.length === 0) return <Banner tone="info">No sample is being tested, so no report can be added.</Banner>;

  return (
    <form onSubmit={submit} noValidate className="rounded-[10px] border border-line bg-surface-2 p-[14px]">
      <h3 className="mb-2">Add a sample’s report</h3>
      <p className="mb-3 text-[13px] text-muted">
        One PDF per sample, each with its own ULR. Uploading again for a sample replaces its draft. Confirm the booking ID
        from your worksheet so the report lands on the right booking.
      </p>
      <FieldGrid>
        <Field label="Sample" error={errors.sampleId?.message}>
          <Select {...register('sampleId')}>
            {testing.map((sample) => (
              <option key={sample.id} value={sample.id}>
                {sample.sampleRef} · {sampleTitle(sample)}
                {sample.labSampleId ? ` (${sample.labSampleId})` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Booking ID" error={errors.confirmedCode?.message}>
          <Input placeholder="LS-…" autoComplete="off" {...register('confirmedCode')} />
        </Field>
        <Field label="ULR printed on the report" error={errors.ulr?.message}>
          <Input placeholder="TC778126000041F" autoComplete="off" {...register('ulr')} />
        </Field>
        <Field label="Report number" hint="Your own report number, shown beside the ULR." error={errors.reportNumber?.message}>
          <Input placeholder="LAB/2026/0041" autoComplete="off" {...register('reportNumber')} />
        </Field>
        <Field label="Signed report PDF" className="col-span-full" error={errors.file?.message}>
          <Controller
            control={control}
            name="file"
            render={({ field }) => <FileUpload value={field.value} onChange={field.onChange} disabled={upload.isPending} />}
          />
        </Field>
      </FieldGrid>
      <FormError>{formError}</FormError>
      <div className="mt-3 flex justify-end">
        <Button type="submit" disabled={upload.isPending}>
          <Icon name="upload" size={16} /> {upload.isPending ? 'Uploading…' : 'Upload PDF'}
        </Button>
      </div>
    </form>
  );
}

/**
 * The lab's "Upload report": every sample with its report, a form to add one sample's PDF with its
 * ULR, and "Release" for the chosen samples whose drafts are ready. The booking is released with
 * the last sample.
 */
export function ReportWorkDialog({ bookingId, code, onClose }: { bookingId: string; code: string; onClose: () => void }) {
  const { toast } = useToast();
  const booking = useBooking(bookingId);
  const release = useBookingAction();
  // The samples the lab unticked; every ready sample is chosen unless unticked.
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const data = booking.data;
  const ready = data ? canRelease(data) : false;
  const releasable = data ? reportCoverage(data.samples, data.reports).releasable : [];
  const chosenIds = releasable.filter((sample) => !unticked.has(sample.id)).map((sample) => sample.id);
  const chosen = new Set(chosenIds);
  const last = data ? releasesBooking(data, chosenIds) : false;
  const toggle = (sampleId: string) =>
    setUnticked((current) => {
      const next = new Set(current);
      if (next.has(sampleId)) next.delete(sampleId);
      else next.add(sampleId);
      return next;
    });

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={`Reports · ${code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={release.isPending}>
            Close
          </Button>
          <Button
            variant="primary"
            disabled={!ready || chosenIds.length === 0 || release.isPending}
            title={ready ? undefined : 'Upload a sample’s report first'}
            onClick={() =>
              release.mutate(
                { type: 'release', id: bookingId, body: { sampleIds: chosenIds } },
                {
                  onSuccess: (released) => {
                    toast(
                      released.status === 'RELEASED'
                        ? 'Released. The buyer can see every report.'
                        : `Released ${plural(chosenIds.length, 'sample')}. The buyer can see ${chosenIds.length === 1 ? 'its report' : 'their reports'}.`,
                    );
                    setUnticked(new Set());
                    if (released.status === 'RELEASED') onClose();
                  },
                  onError: (error) => toast(errorMessage(error), { tone: 'bad' }),
                },
              )
            }
          >
            {release.isPending
              ? 'Releasing…'
              : chosenIds.length > 0
                ? `Release ${plural(chosenIds.length, 'sample')}`
                : 'Release to buyer'}
          </Button>
        </>
      }
    >
      {booking.isPending ? (
        <Loading />
      ) : booking.isError ? (
        <ErrorState title="Could not load the booking" onRetry={() => booking.refetch()}>
          {errorMessage(booking.error)}
        </ErrorState>
      ) : (
        <>
          <p className="mb-3 text-[13px] text-muted">
            {samplesText(data!.samples.map((sample) => sample.name))}
            {data!.deadlines.reportDueDate ? ` · due ${formatDate(data!.deadlines.reportDueDate)}` : ''}. Upload one PDF per
            sample. Nothing is shown to the buyer until you release it.
          </p>
          <SampleReportList booking={data!} chosen={chosen} onToggle={ready ? toggle : undefined} />
          {data!.allowedActions.includes('upload_report') ? (
            <UploadForm key={data!.reports.length} booking={data!} />
          ) : (
            <Banner tone="info">This booking is not in testing, so no report can be added.</Banner>
          )}
          {ready && chosenIds.length > 0 ? (
            <p className="mt-3 text-[13px]">
              Releasing shows the chosen reports to the buyer, makes their ULRs verifiable and makes your share for those
              samples available.{' '}
              {last
                ? 'No sample is left in testing after this, so the booking is released.'
                : 'The booking is released with its last sample.'}
            </p>
          ) : null}
        </>
      )}
    </Modal>
  );
}

/* ---------- amendment ---------- */

/** "Issue amendment": a corrected PDF under the same ULR; the current version becomes superseded. */
export function AmendReportDialog({ booking, onClose }: { booking: Pick<BookingDetail, 'id' | 'code' | 'reports' | 'samples'>; onClose: () => void }) {
  const { toast } = useToast();
  const amend = useAmendReport();
  const current = currentReleased(booking.reports);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    control,
    getValues,
    formState: { errors },
  } = useForm<AmendReportFormValues, unknown, { reason: string }>({
    resolver: amendReportResolver,
    defaultValues: { reportId: current[0]?.id ?? '', reason: '', file: null },
  });

  const submit = handleSubmit(({ reason }) => {
    setFormError(null);
    const { reportId, file } = getValues();
    amend.mutate(
      { bookingId: booking.id, reportId, reason, file: file as File },
      {
        onSuccess: (report) => {
          toast(`Version ${report.version} released. The previous version is marked superseded.`);
          onClose();
        },
        onError: (error) => setFormError(applyApiErrorWithCodes(error, setError, AMEND_REPORT_FIELDS, { DUPLICATE_ULR: 'file' })),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Issue an amendment · ${booking.code}`}
      footer={
        <>
          <Button onClick={onClose} disabled={amend.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={amend.isPending || current.length === 0}>
            {amend.isPending ? 'Releasing…' : 'Release amendment'}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-[14px]">
        The current report is marked superseded and the corrected PDF is released as the next version at once. The ULR stays
        the same; the verify page shows the latest version.
      </p>
      {current.length === 0 ? (
        <Banner tone="warn">There is no released report to amend.</Banner>
      ) : (
        <FieldGrid>
          <Field label="Report to replace" className="col-span-full">
            <Select {...register('reportId')} disabled={current.length === 1}>
              {current.map((report) => (
                <option key={report.id} value={report.id}>
                  {report.ulr} · version {report.version} · {reportSampleLabel(report, booking.samples)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Corrected, signed PDF" className="col-span-full" error={errors.file?.message}>
            <Controller
              control={control}
              name="file"
              render={({ field }) => <FileUpload value={field.value} onChange={field.onChange} disabled={amend.isPending} />}
            />
          </Field>
          <Field label="Reason for amendment" className="col-span-full" hint="Shown with the new version." error={errors.reason?.message}>
            <Textarea placeholder="Typing error in the elongation value" {...register('reason')} />
          </Field>
        </FieldGrid>
      )}
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/* ---------- share links ---------- */

function linkState(link: ShareLink, now: number): { label: string; tone: ChipTone; live: boolean } {
  if (link.revokedAt) return { label: 'Revoked', tone: 'neutral', live: false };
  if (Date.parse(link.expiresAt) <= now) return { label: 'Expired', tone: 'neutral', live: false };
  return { label: `Valid until ${formatDate(link.expiresAt)}`, tone: 'good', live: true };
}

function CopyButton({ text }: { text: string }) {
  const { toast } = useToast();
  return (
    <Button
      size="sm"
      onClick={() =>
        navigator.clipboard
          .writeText(text)
          .then(() => toast('Link copied'))
          .catch(() => toast('Could not copy. Select the link and copy it yourself.', { tone: 'bad' }))
      }
    >
      Copy
    </Button>
  );
}

/** The buyer's share links to one released report: make a new one with an expiry, copy, revoke. */
export function ShareLinksDialog({ bookingId, report, onClose }: { bookingId: string; report: Report; onClose: () => void }) {
  const { toast } = useToast();
  const now = useNow();
  const create = useCreateShareLink();
  const revoke = useRevokeShareLink();
  const [created, setCreated] = useState<ShareLink | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const links = [...(report.shareLinks ?? [])].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: shareLinkResolver, defaultValues: SHARE_LINK_DEFAULTS });

  const submit = handleSubmit(({ expiresInDays }) => {
    setFormError(null);
    create.mutate(
      { bookingId, reportId: report.id, expiresInDays },
      {
        onSuccess: (link) => {
          setCreated(link);
          toast('Share link created');
        },
        onError: (error) => setFormError(applyApiError(error, setError, ['expiresInDays'])),
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      onSubmit={submit}
      title={`Share report ${report.ulr}`}
      footer={
        <>
          <Button onClick={onClose}>Done</Button>
          <Button type="submit" variant="primary" disabled={create.isPending}>
            <Icon name="link" size={16} /> {create.isPending ? 'Creating…' : 'Create share link'}
          </Button>
        </>
      }
    >
      <p className="mb-3 text-[14px]">
        Anyone with the link can open and download this report (version {report.version}, {coverageLabel(report)}) without
        signing in, until it expires or you revoke it.
      </p>
      <Field label="Link valid for (days)" hint="1 to 90 days." error={errors.expiresInDays?.message} className="max-w-[220px]">
        <Input type="number" inputMode="numeric" min={1} max={90} {...register('expiresInDays')} />
      </Field>
      <FormError>{formError}</FormError>
      {created ? (
        <Banner tone="good" className="mt-4">
          <span className="block break-all font-medium">{shareUrl(origin, created.token)}</span>
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <CopyButton text={shareUrl(origin, created.token)} />
            <span className="text-[13px]">Valid until {formatDateTime(created.expiresAt)}</span>
          </span>
        </Banner>
      ) : null}
      {links.length ? (
        <>
          <h3 className="mt-5 mb-2">Links to this report</h3>
          <div className="grid gap-2">
            {links.map((link) => {
              const state = linkState(link, now);
              const url = shareUrl(origin, link.token);
              return (
                <div key={link.id} className="flex flex-wrap items-center gap-2 rounded-[10px] border border-line px-[14px] py-[10px]">
                  <span className="min-w-0 flex-1 basis-[200px] truncate text-[13px]" title={url}>
                    {url}
                  </span>
                  <Chip tone={state.tone}>{state.label}</Chip>
                  {state.live ? (
                    <>
                      <CopyButton text={url} />
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={revoke.isPending}
                        onClick={() =>
                          revoke.mutate(
                            { bookingId, linkId: link.id },
                            {
                              onSuccess: () => {
                                if (created?.id === link.id) setCreated(null);
                                toast('Link revoked. It no longer opens the report.');
                              },
                              onError: (error) => toast(errorMessage(error), { tone: 'bad' }),
                            },
                          )
                        }
                      >
                        Revoke
                      </Button>
                    </>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      ) : null}
    </Modal>
  );
}

/** File name, size and the start of the hash, for a report row. */
export function reportFileLine(report: Pick<Report, 'fileName' | 'sizeBytes' | 'sha256'>): string {
  return `${report.fileName} · ${formatFileSize(report.sizeBytes)} · SHA-256 ${report.sha256.slice(0, 12)}…`;
}
