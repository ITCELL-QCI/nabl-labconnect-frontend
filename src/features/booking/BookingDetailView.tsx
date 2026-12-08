'use client';

import { useParams, usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { BookingDetail, Role } from '@/contract';
import {
  BookingHeader,
  BookingTestsTable,
  NextActionBox,
  PriceBreakdown,
  ProgressTrack,
  Timeline,
} from '@/components/booking';
import {
  Banner,
  Button,
  ButtonLink,
  Chip,
  EmptyState,
  ErrorState,
  Icon,
  KeyValue,
  Loading,
  Panel,
  PanelBody,
  PanelHeader,
  TwoColumn,
  useToast,
  type ChipTone,
} from '@/components/ui';
import { FileRow } from '@/features/files/FileRow';
import { FeedbackPanel, RateLab } from '@/features/disputes/DisputeDialogs';
import { InvoicesPanel } from '@/features/payment/InvoicesPanel';
import {
  CONFIRM_POLL_MS,
  PAYMENT_PARAM,
  paymentNotice,
  readPaymentReturn,
  type PaymentNotice,
} from '@/features/payment/return';
import { ReportsPanel } from '@/features/reports/ReportsPanel';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/forms';
import { formatBps, formatDate, formatDateTime, formatINR, timeLeft } from '@/lib/format';
import { useSession } from '@/lib/session-context';
import { useNow } from '@/lib/use-now';
import { useBookingActionUi, type ActionTarget } from './ActionDialogs';
import { useBooking } from './hooks';
import { responseText } from '@/features/request-form/answers';
import { useJourneyActions } from './JourneyActions';
import {
  DISPATCH_MODE_LABEL,
  FLAG_LABEL,
  HAZARD_LABEL,
  INTAKE_OUTCOME_LABEL,
  PAYMENT_METHOD_LABEL,
  REFUND_TRIGGER_LABEL,
  slotText,
} from './labels';
import { isJourneyAction, nextAction, stageTimes, type NextButton } from './next-action';

const BACK: Record<Role, string> = { buyer: '/bookings', lab: '/lab/bookings', admin: '/admin/bookings' };

const COUNTER_STATUS: Record<NonNullable<BookingDetail['counter']>['status'], { label: string; tone: ChipTone }> = {
  pending: { label: 'Waiting for the buyer', tone: 'warn' },
  accepted: { label: 'Accepted by the buyer', tone: 'good' },
  declined: { label: 'Declined by the buyer', tone: 'bad' },
  expired: { label: 'Expired', tone: 'bad' },
};

const LAB_SHARE: Record<NonNullable<BookingDetail['labShareStatus']>, string> = {
  pending: 'pending until the report is released',
  available: 'available to disburse',
  refunded: 'returned to the buyer',
};

function CounterPanel({ booking, role, now }: { booking: BookingDetail; role: Role; now: number }) {
  const counter = booking.counter;
  if (!counter) return null;
  const status = COUNTER_STATUS[counter.status];
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">{role === 'lab' ? 'Your proposal' : 'The lab’s proposal'}</h2>
        <Chip tone={status.tone}>{status.label}</Chip>
      </PanelHeader>
      <PanelBody>
        <KeyValue
          className="my-0"
          items={[
            counter.proposedDate
              ? { label: 'Arrival date', value: `${formatDate(counter.proposedDate)} instead of the requested date` }
              : null,
            counter.priceAdjustmentPaise !== 0 && {
              label: 'Price change',
              value: `${formatINR(counter.priceAdjustmentPaise, { signed: true })} on the tests, before GST`,
            },
            counter.proposedQtyPerSample ? { label: 'Quantity per sample', value: counter.proposedQtyPerSample } : null,
            { label: 'Message', value: `“${counter.note}”` },
            { label: 'Total with the changes', value: <b>{formatINR(counter.proposedPrice.totalPaise)}</b> },
            counter.status === 'pending' && {
              label: 'Reply by',
              value: `${formatDateTime(counter.respondBy)} (${timeLeft(counter.respondBy, now)})`,
            },
            { label: 'Proposed', value: formatDateTime(counter.createdAt) },
          ]}
        />
      </PanelBody>
    </Panel>
  );
}

function SamplePanel({ booking, role }: { booking: BookingDetail; role: Role }) {
  const { dispatch, intake } = booking;
  const labIds = booking.samples.map((sample) => sample.labSampleId).filter(Boolean);
  return (
    <Panel>
      <PanelHeader>
        <h2>Sample</h2>
      </PanelHeader>
      <PanelBody>
        <KeyValue
          className="my-0"
          items={[
            { label: 'Item', value: `${booking.itemName}${booking.grade ? `, ${booking.grade}` : ''}` },
            { label: 'Batch', value: booking.batchNo },
            { label: 'Samples', value: `${booking.sampleCount} × ${booking.qtyPerSample ?? 'as per method'}` },
            { label: 'Hazard class', value: HAZARD_LABEL[booking.hazardClass] },
            { label: 'Sent by', value: DISPATCH_MODE_LABEL[booking.dispatchMode] },
            { label: 'Expected at lab', value: `${formatDate(booking.requestedDate)}, ${slotText(booking.slot)}` },
            {
              label: 'Deliver to',
              value: (
                <>
                  {booking.lab.name}, {booking.lab.address}
                  <br />
                  <span className="text-muted">{booking.lab.receivingHours}</span>
                </>
              ),
            },
            role !== 'buyer' && {
              label: 'From',
              value: (
                <>
                  {booking.buyer.contactName}, {booking.buyer.orgName}
                  <br />
                  <span className="text-muted">
                    {booking.buyer.site.label} · {booking.buyer.site.address}
                    {booking.buyer.email ? ` · ${booking.buyer.email}` : ''}
                    {booking.buyer.phone ? ` · ${booking.buyer.phone}` : ''}
                  </span>
                </>
              ),
            },
            dispatch && {
              label: 'Dispatch',
              value: `${dispatch.mode === 'courier' ? `${dispatch.courierName ?? 'Courier'}, AWB ${dispatch.awbNo ?? '—'}` : 'In person'}; due ${formatDate(dispatch.expectedArrival)}`,
            },
            intake && {
              label: 'Intake',
              value: (
                <>
                  {INTAKE_OUTCOME_LABEL[intake.outcome]} by {intake.checkedByName}, {formatDateTime(intake.checkedAt)}
                  {labIds.length ? (
                    <>
                      <br />
                      Lab Sample ID: {labIds.join(', ')}
                    </>
                  ) : null}
                  {intake.note ? (
                    <>
                      <br />
                      <span className="text-muted">{intake.note}</span>
                    </>
                  ) : null}
                </>
              ),
            },
            booking.notes ? { label: 'Notes', value: booking.notes } : null,
          ]}
        />
      </PanelBody>
    </Panel>
  );
}

function PaymentPanel({ booking, role }: { booking: BookingDetail; role: Role }) {
  const { price, payment, refund } = booking;
  const unpriced = booking.lines.some((line) => line.unitPricePaise === null) && !booking.counter;
  return (
    <Panel>
      <PanelHeader>
        <h2 className="flex-1">Payment</h2>
        {payment?.status === 'captured' ? <Chip tone="good">Paid</Chip> : null}
      </PanelHeader>
      <PanelBody>
        <PriceBreakdown
          className="my-0"
          testsPaise={price.testsPaise}
          priceAdjustmentPaise={price.priceAdjustmentPaise}
          gstPaise={price.gstPaise}
          platformFeePaise={price.platformFeePaise}
          platformFeeGstPaise={price.platformFeeGstPaise}
          totalPaise={price.totalPaise}
          labNetPaise={price.labNetPaise}
          platformRevenuePaise={price.platformRevenuePaise}
        />
        <p className="mt-[10px] text-[13px] text-muted">
          GST {formatBps(price.gstRateBps)} · platform fee {formatBps(price.platformFeeRateBps)}
          {price.commissionRateBps !== undefined && price.commissionPaise !== undefined
            ? ` · commission ${formatBps(price.commissionRateBps)} (${formatINR(price.commissionPaise)})`
            : ''}
          . Rates are fixed for this booking.
        </p>
        {unpriced ? (
          <p className="mt-[10px] text-[13px] text-warn">
            A “price on request” test is not in this total yet. The lab sets its price with a proposal.
          </p>
        ) : null}
        {payment ? (
          <p className="mt-[10px] text-[13px] text-muted">
            Paid {formatDateTime(payment.paidAt)}
            {payment.method ? ` by ${PAYMENT_METHOD_LABEL[payment.method]}` : ''}
            {payment.gatewayRef ? ` · ${payment.gatewayRef}` : ''}. Held until the report is released.
          </p>
        ) : null}
        {refund ? (
          <Banner tone={refund.status === 'processed' ? 'good' : 'warn'} flush className="mt-3">
            Refund {formatINR(refund.amountPaise)}: {REFUND_TRIGGER_LABEL[refund.trigger]}
            {refund.feeWithheldPaise ? `, ${formatINR(refund.feeWithheldPaise)} fee kept` : ''} ({refund.status})
          </Banner>
        ) : null}
        {role !== 'buyer' && booking.labShareStatus ? (
          <p className="mt-[10px] text-[13px]">
            Lab’s share: <b>{LAB_SHARE[booking.labShareStatus]}</b>
          </p>
        ) : null}
      </PanelBody>
    </Panel>
  );
}

/**
 * The request form the buyer sent for each material: the answers to the lab's online form, as asked
 * when they booked, or the filled PDF. Shown when at least one was answered online.
 */
function RequestFormsPanel({ forms }: { forms: BookingDetail['requestForms'] }) {
  const several = forms.length > 1;
  return (
    <Panel>
      <PanelHeader>
        <h2>{several ? 'Request forms' : 'Request form'}</h2>
      </PanelHeader>
      <PanelBody className="grid gap-[18px]">
        {forms.map((form) => (
          <section key={form.material} className="grid gap-2">
            {several ? <h3 className="text-[15px] font-semibold">{form.material}</h3> : null}
            {form.responses ? (
              <KeyValue
                className="my-0"
                items={form.responses.map((response) => ({
                  label: response.label,
                  value: responseText(response) ?? <span className="text-muted">Not answered</span>,
                }))}
              />
            ) : form.file ? (
              <FileRow file={form.file} label="Filled request form" />
            ) : null}
          </section>
        ))}
      </PanelBody>
    </Panel>
  );
}

function FilesPanel({ booking }: { booking: BookingDetail }) {
  const photos = booking.intake?.photos ?? [];
  const filled = booking.requestForms.flatMap((form) => (form.file ? [{ file: form.file, material: form.material }] : []));
  const count = filled.length + booking.documents.length + photos.length;
  return (
    <Panel>
      <PanelHeader>
        <h2>Attached files</h2>
      </PanelHeader>
      {count === 0 ? (
        <EmptyState title="No files attached" className="py-6" />
      ) : (
        <PanelBody className="grid gap-2">
          {filled.map(({ file, material }) => (
            <FileRow
              key={file.id}
              file={file}
              label={booking.requestForms.length > 1 ? `Filled request form · ${material}` : 'Filled request form'}
            />
          ))}
          {booking.documents.map((file) => (
            <FileRow key={file.id} file={file} label="Document" />
          ))}
          {photos.map((file) => (
            <FileRow key={file.id} file={file} label="Intake photo" />
          ))}
        </PanelBody>
      )}
    </Panel>
  );
}

const PAYMENT_NOTICE: Record<Exclude<PaymentNotice, 'received'>, { tone: 'info' | 'warn' | 'bad'; title: string; text: string }> = {
  confirming: {
    tone: 'info',
    title: 'Confirming your payment…',
    text: 'The payment gateway is telling us about your payment. This page updates by itself in a moment.',
  },
  slow: {
    tone: 'warn',
    title: 'Still waiting for the payment confirmation.',
    text: 'Refresh this page in a minute. If the money left your account you will not be charged twice.',
  },
  failed: {
    tone: 'bad',
    title: 'Payment failed: the bank declined it.',
    text: 'No money was taken. Try again or use another method.',
  },
};

const REPORT_STAGE: readonly BookingDetail['status'][] = ['IN_TESTING', 'RELEASED', 'DISPUTED', 'CLOSED'];

function Detail({ booking, role, notice }: { booking: BookingDetail; role: Role; notice: PaymentNotice | null }) {
  const now = useNow();
  const actions = useBookingActionUi();
  const journey = useJourneyActions(booking, role);
  const next = nextAction(booking, role, now);
  const target: ActionTarget = booking;
  const busy = actions.busyId === booking.id;

  const button = (spec: NextButton) => {
    const content = (
      <>
        {spec.icon ? <Icon name={spec.icon} size={16} /> : null}
        {spec.label}
      </>
    );
    if (spec.action === 'rate') return <RateLab key="rate" booking={booking} />;
    if (isJourneyAction(spec.action)) {
      const handler = journey.handlers[spec.action];
      const busyLabel = journey.busy[spec.action];
      return (
        <Button
          key={spec.action}
          variant={spec.variant}
          disabled={Boolean(busyLabel) || Boolean(spec.disabledReason)}
          title={spec.disabledReason}
          onClick={handler}
        >
          {spec.icon ? <Icon name={spec.icon} size={16} /> : null}
          {busyLabel ?? spec.label}
        </Button>
      );
    }
    const action = spec.action;
    return (
      <Button
        key={action}
        variant={spec.variant}
        disabled={busy || Boolean(spec.disabledReason)}
        title={spec.disabledReason}
        onClick={() => actions.start(action, target)}
      >
        {content}
      </Button>
    );
  };

  return (
    <>
      <ButtonLink href={BACK[role]} variant="link">
        <Icon name="back" size={16} /> Back
      </ButtonLink>
      <BookingHeader code={booking.code} status={booking.status} viewer={role} flags={booking.flags.map((flag) => FLAG_LABEL[flag])}>
        {booking.itemName} · batch {booking.batchNo} · {booking.buyer.orgName} → {booking.lab.name}
      </BookingHeader>

      <Panel className="mt-4">
        <PanelBody>
          <ProgressTrack status={booking.status} step={booking.progress.step} times={stageTimes(booking)} />
        </PanelBody>
      </Panel>

      {notice && notice !== 'received' ? (
        <Banner tone={PAYMENT_NOTICE[notice].tone} title={PAYMENT_NOTICE[notice].title} className="mt-4" flush>
          {PAYMENT_NOTICE[notice].text}
        </Banner>
      ) : null}

      <NextActionBox
        key={`${booking.status}-${role}`}
        title={next.title}
        tone={next.tone}
        actions={next.buttons.length ? next.buttons.map(button) : undefined}
      >
        {next.lines.length
          ? next.lines.map((line, index) => (
              <p key={index} className={index ? 'mt-1' : undefined}>
                {line}
              </p>
            ))
          : null}
      </NextActionBox>

      <TwoColumn>
        <div>
          <Panel>
            <PanelHeader>
              <h2>Tests</h2>
            </PanelHeader>
            <BookingTestsTable lines={booking.lines} />
          </Panel>
          {booking.reports.length || REPORT_STAGE.includes(booking.status) ? (
            <ReportsPanel
              booking={booking}
              role={role}
              onUpload={journey.openUpload}
              onShare={role === 'buyer' && booking.allowedActions.includes('create_share_link') ? journey.openShare : undefined}
            />
          ) : null}
          <SamplePanel booking={booking} role={role} />
          {booking.requestForms.some((form) => form.responses) ? <RequestFormsPanel forms={booking.requestForms} /> : null}
          <FilesPanel booking={booking} />
        </div>
        <div>
          <FeedbackPanel booking={booking} role={role} />
          {booking.counter ? <CounterPanel booking={booking} role={role} now={now} /> : null}
          <PaymentPanel booking={booking} role={role} />
          {booking.payment || booking.deadlines.payBy ? <InvoicesPanel bookingId={booking.id} /> : null}
          <Panel>
            <PanelHeader>
              <h2>Activity</h2>
            </PanelHeader>
            <PanelBody>
              {booking.events.length ? (
                <Timeline
                  events={[...booking.events].reverse().map((event) => ({
                    id: event.id,
                    text: event.text,
                    at: event.createdAt,
                    actor: event.actorName,
                  }))}
                />
              ) : (
                <p className="text-[14px] text-muted">Nothing has happened yet.</p>
              )}
            </PanelBody>
          </Panel>
        </div>
      </TwoColumn>
      {actions.dialogs}
      {journey.dialogs}
    </>
  );
}

/** The booking page shared by the buyer, the lab and the admin. */
export function BookingDetailView() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { toast } = useToast();
  const session = useSession();
  const role = session?.role ?? 'buyer';
  const returned = readPaymentReturn(params.get(PAYMENT_PARAM));
  const [returnedAt] = useState(() => Date.now());
  const now = useNow(returned ? 1000 : 60_000);
  // While a payment is being confirmed the booking is refreshed every two seconds.
  const booking = useBooking(id, {
    pollMs: (data) =>
      data && paymentNotice(returned, data.status, now - returnedAt) === 'confirming' ? CONFIRM_POLL_MS : 60_000,
  });
  const notice = booking.data ? paymentNotice(returned, booking.data.status, now - returnedAt) : null;

  useEffect(() => {
    if (notice !== 'received') return;
    toast('Payment received. Print the slips next.');
    router.replace(pathname, { scroll: false });
  }, [notice, toast, router, pathname]);

  if (booking.isPending) return <Loading />;
  if (booking.isError) {
    const missing =
      isApiError(booking.error) &&
      (booking.error.status === 404 || booking.error.status === 403 || booking.error.code === 'VALIDATION_FAILED');
    return (
      <>
        <ButtonLink href={BACK[role]} variant="link">
          <Icon name="back" size={16} /> Back
        </ButtonLink>
        <Panel className="mt-3">
          {missing ? (
            <EmptyState title="Booking not found.">It does not exist, or it belongs to another organisation.</EmptyState>
          ) : (
            <ErrorState title="Could not load this booking" onRetry={() => booking.refetch()}>
              {errorMessage(booking.error)}
            </ErrorState>
          )}
        </Panel>
      </>
    );
  }
  return <Detail booking={booking.data} role={role} notice={notice} />;
}
