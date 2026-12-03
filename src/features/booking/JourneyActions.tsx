'use client';

import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import type { BookingDetail, Report, Role } from '@/contract';
import { Banner, Button, Field, FormError, Modal, Textarea, useToast } from '@/components/ui';
import { AdminCancelDialog, ClearFlagsDialog, ProcessRefundDialog } from '@/features/admin/BookingAdminDialogs';
import { RecordDispatchDialog, SlipsDialog, UpdateDispatchDialog } from '@/features/dispatch/DispatchDialogs';
import { CloseDisputeDialog, RaiseDisputeDialog } from '@/features/disputes/DisputeDialogs';
import { CheckInDialog, checkInTarget } from '@/features/intake/CheckInDialog';
import { newIdempotencyKey, useStartPayment } from '@/features/payment/hooks';
import { currentReleased } from '@/features/reports/coverage';
import { AmendReportDialog, ReportWorkDialog, ShareLinksDialog } from '@/features/reports/ReportDialogs';
import { REPORTS_PANEL_ID } from '@/features/reports/ReportsPanel';
import { useOpenReport } from '@/features/reports/hooks';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatINR } from '@/lib/format';
import { cancelResolver } from './forms';
import { useBookingAction } from './hooks';
import type { JourneyAction } from './next-action';
import { useRefundRates } from './rates';
import { cancelRefundPreview, intakeRejectionPreview, refundSentence } from './refund';

interface DialogProps {
  booking: BookingDetail;
  onClose: () => void;
}

/** Cancelling a paid booking: the buyer before dispatch, or the lab ("Cancel and refund buyer"). Shows the refund first. */
function PaidCancelDialog({ booking, role, onClose }: DialogProps & { role: Role }) {
  const { toast } = useToast();
  const rates = useRefundRates();
  const act = useBookingAction();
  const [formError, setFormError] = useState<string | null>(null);
  const lab = role === 'lab';
  const refund = cancelRefundPreview(booking, role, rates);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ resolver: cancelResolver, defaultValues: { reason: '' } });

  const submit = handleSubmit((body) => {
    setFormError(null);
    act.mutate(
      { type: 'cancel', id: booking.id, body },
      {
        onSuccess: (cancelled) => {
          const amount = cancelled.refund ? formatINR(cancelled.refund.amountPaise) : null;
          toast(
            lab
              ? `Cancelled. The buyer gets a full refund${amount ? ` of ${amount}` : ''}.`
              : `Booking cancelled. Refund${amount ? ` of ${amount}` : ''} started.`,
          );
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
      title={lab ? 'Cancel and refund the buyer?' : 'Cancel this booking?'}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Keep booking
          </Button>
          <Button type="submit" variant="danger" disabled={act.isPending}>
            {act.isPending ? 'Cancelling…' : lab ? 'Cancel and refund' : 'Cancel booking'}
          </Button>
        </>
      }
    >
      <p className="mb-[14px] text-[14px]">
        {refund ? <b>{refundSentence(refund, lab ? 'lab' : 'buyer')}</b> : null}{' '}
        {lab
          ? 'The buyer is told and the slot is freed. Return the sample if it has already arrived.'
          : 'The lab is told and the slot is freed. Don’t send the sample.'}
      </p>
      <Field label="Reason" error={errors.reason?.message}>
        <Textarea
          placeholder={lab ? 'Equipment breakdown: the tensile tester is down until next week.' : 'We no longer need this test.'}
          {...register('reason')}
        />
      </Field>
      <FormError>{formError}</FormError>
    </Modal>
  );
}

/** The buyer's answer to a deviation found at intake. */
function DeviationDialog({ booking, decline, onClose }: DialogProps & { decline: boolean }) {
  const { toast } = useToast();
  const rates = useRefundRates();
  const act = useBookingAction();
  const refund = intakeRejectionPreview(booking, rates);
  return (
    <Modal
      open
      onClose={onClose}
      title={decline ? 'Decline and get a refund?' : 'Agree to the deviation?'}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Go back
          </Button>
          <Button
            variant={decline ? 'danger' : 'primary'}
            disabled={act.isPending}
            onClick={() =>
              act.mutate(
                { type: decline ? 'decline_deviation' : 'consent_deviation', id: booking.id },
                {
                  onSuccess: (updated) => {
                    toast(
                      decline
                        ? `Sample rejected. Refund${updated.refund ? ` of ${formatINR(updated.refund.amountPaise)}` : ''} started.`
                        : 'Thanks. Testing continues.',
                    );
                    onClose();
                  },
                },
              )
            }
          >
            {act.isPending ? 'Sending…' : decline ? 'Decline and get refund' : 'Agree and continue'}
          </Button>
        </>
      }
    >
      {booking.intake?.note ? (
        <Banner tone="warn" title="Intake note:">
          {booking.intake.note}
        </Banner>
      ) : null}
      <p className="text-[14px]">
        {decline ? (
          <>
            The sample is not tested. <b>{refundSentence(refund, 'buyer')}</b>
          </>
        ) : (
          'The lab tests the sample as it is and the report notes the deviation. This cannot be undone.'
        )}
      </p>
      <FormError>{act.isError ? errorMessage(act.error) : null}</FormError>
    </Modal>
  );
}

type Dialog =
  | {
      kind:
        | 'slips'
        | 'dispatch'
        | 'update_dispatch'
        | 'cancel_paid'
        | 'consent'
        | 'decline'
        | 'check_in'
        | 'upload'
        | 'amend'
        | 'raise_dispute'
        | 'close_dispute'
        | 'clear_flags'
        | 'admin_cancel'
        | 'process_refund';
    }
  | { kind: 'share'; reportId: string };

function scrollToReports() {
  document.getElementById(REPORTS_PANEL_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/**
 * The booking page's actions for the rest of the journey: pay, slips, dispatch, cancel after
 * payment, intake, deviation, reports, share links, disputes and the admin's controls.
 * `handlers` go to the next-action box, `openShare` and `openUpload` to the reports panel; render
 * `dialogs` once. Rating has no dialog: the next-action box shows the stars in its place.
 */
export function useJourneyActions(booking: BookingDetail, role: Role) {
  const { toast } = useToast();
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const pay = useStartPayment();
  const { open: openReport, openingId } = useOpenReport();
  const released = currentReleased(booking.reports);

  const handlers: Record<JourneyAction, () => void> = {
    pay: () =>
      pay.mutate(
        { bookingId: booking.id, method: 'upi', idempotencyKey: newIdempotencyKey() },
        { onError: (error) => toast(errorMessage(error), { tone: 'bad' }) },
      ),
    view_slips: () => setDialog({ kind: 'slips' }),
    record_dispatch: () => setDialog({ kind: 'dispatch' }),
    update_dispatch: () => setDialog({ kind: 'update_dispatch' }),
    cancel_paid: () => setDialog({ kind: 'cancel_paid' }),
    lab_cancel: () => setDialog({ kind: 'cancel_paid' }),
    consent_deviation: () => setDialog({ kind: 'consent' }),
    decline_deviation: () => setDialog({ kind: 'decline' }),
    check_in: () => setDialog({ kind: 'check_in' }),
    upload_report: () => setDialog({ kind: 'upload' }),
    amend_report: () => setDialog({ kind: 'amend' }),
    download_report: () => (released.length === 1 ? void openReport(released[0]!.id) : scrollToReports()),
    create_share_link: () => (released.length === 1 ? setDialog({ kind: 'share', reportId: released[0]!.id }) : scrollToReports()),
    raise_dispute: () => setDialog({ kind: 'raise_dispute' }),
    rate: () => undefined,
    close_dispute: () => setDialog({ kind: 'close_dispute' }),
    clear_flags: () => setDialog({ kind: 'clear_flags' }),
    admin_cancel: () => setDialog({ kind: 'admin_cancel' }),
    process_refund: () => setDialog({ kind: 'process_refund' }),
  };

  /** Actions in progress, so their buttons can say so. */
  const busy: Partial<Record<JourneyAction, string>> = {
    ...(pay.isPending || pay.isSuccess ? { pay: 'Opening checkout…' } : {}),
    ...(openingId && released.length === 1 ? { download_report: 'Opening…' } : {}),
  };

  const close = () => setDialog(null);
  let dialogs: ReactNode = null;
  if (dialog) {
    switch (dialog.kind) {
      case 'slips':
        dialogs = <SlipsDialog booking={booking} onClose={close} />;
        break;
      case 'dispatch':
        dialogs = <RecordDispatchDialog booking={booking} onClose={close} />;
        break;
      case 'update_dispatch':
        dialogs = booking.dispatch ? <UpdateDispatchDialog booking={{ ...booking, dispatch: booking.dispatch }} onClose={close} /> : null;
        break;
      case 'cancel_paid':
        dialogs = <PaidCancelDialog booking={booking} role={role} onClose={close} />;
        break;
      case 'consent':
      case 'decline':
        dialogs = <DeviationDialog booking={booking} decline={dialog.kind === 'decline'} onClose={close} />;
        break;
      case 'check_in':
        dialogs = <CheckInDialog target={checkInTarget(booking)} onClose={close} />;
        break;
      case 'upload':
        dialogs = <ReportWorkDialog bookingId={booking.id} code={booking.code} onClose={close} />;
        break;
      case 'amend':
        dialogs = <AmendReportDialog booking={booking} onClose={close} />;
        break;
      case 'raise_dispute':
        dialogs = <RaiseDisputeDialog booking={booking} onClose={close} />;
        break;
      case 'close_dispute':
        dialogs = booking.dispute ? (
          <CloseDisputeDialog dispute={booking.dispute} bookingId={booking.id} bookingCode={booking.code} onClose={close} />
        ) : null;
        break;
      case 'clear_flags':
        dialogs = <ClearFlagsDialog booking={booking} onClose={close} />;
        break;
      case 'admin_cancel':
        dialogs = <AdminCancelDialog booking={booking} onClose={close} />;
        break;
      case 'process_refund':
        dialogs = booking.refund ? (
          <ProcessRefundDialog
            refund={booking.refund}
            bookingId={booking.id}
            bookingCode={booking.code}
            buyerName={booking.buyer.orgName}
            onClose={close}
          />
        ) : null;
        break;
      case 'share': {
        const report = booking.reports.find((r) => r.id === dialog.reportId);
        dialogs = report ? <ShareLinksDialog bookingId={booking.id} report={report} onClose={close} /> : null;
        break;
      }
    }
  }

  return {
    handlers,
    busy,
    dialogs,
    openShare: (report: Report) => setDialog({ kind: 'share', reportId: report.id }),
    openUpload: () => setDialog({ kind: 'upload' }),
  };
}
