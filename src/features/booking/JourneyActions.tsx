'use client';

import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import type { BookingDetail, Report, Role } from '@/contract';
import { Button, Checkbox, Field, FormError, Modal, Textarea, useToast } from '@/components/ui';
import { AdminCancelDialog, ClearFlagsDialog, ProcessRefundDialog } from '@/features/admin/BookingAdminDialogs';
import { RecordDispatchDialog, SlipsDialog, UpdateDispatchDialog } from '@/features/dispatch/DispatchDialogs';
import { ClarifyDisputeDialog, CloseDisputeDialog, RaiseDisputeDialog, SettleDisputeDialog } from '@/features/disputes/DisputeDialogs';
import { useConfirmSatisfied } from '@/features/disputes/hooks';
import { CheckInDialog } from '@/features/intake/CheckInDialog';
import { newIdempotencyKey, useStartPayment } from '@/features/payment/hooks';
import { currentReleased } from '@/features/reports/coverage';
import { AmendReportDialog, ReportWorkDialog, ShareLinksDialog } from '@/features/reports/ReportDialogs';
import { REPORTS_PANEL_ID } from '@/features/reports/ReportsPanel';
import { useOpenReport } from '@/features/reports/hooks';
import { applyApiError, errorMessage } from '@/lib/forms';
import { formatINR, plural } from '@/lib/format';
import { cancelResolver } from './forms';
import { useBookingAction } from './hooks';
import type { JourneyAction } from './next-action';
import { sampleTitle } from './labels';
import { useRefundRates } from './rates';
import { cancelRefundPreview, refundSentence } from './refund';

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
          ? 'The buyer is told. Return the samples if they have already arrived.'
          : 'The lab is told. Don’t send the samples.'}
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

/** The buyer's answer to the deviations found at intake: pick the samples to test anyway, or decline them all. */
function DeviationDialog({ booking, decline, onClose }: DialogProps & { decline: boolean }) {
  const { toast } = useToast();
  const act = useBookingAction();
  const inDeviation = booking.samples.filter((sample) => sample.status === 'deviation');
  const [chosen, setChosen] = useState<ReadonlySet<string>>(() => new Set(inDeviation.map((sample) => sample.id)));
  const declined = decline ? inDeviation : inDeviation.filter((sample) => !chosen.has(sample.id));
  const refundPaise = declined.reduce((sum, sample) => sum + sample.totalPaise, 0);
  const toggle = (id: string, on: boolean) =>
    setChosen((current) => {
      const next = new Set(current);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const send = () =>
    act.mutate(
      decline || chosen.size === 0
        ? { type: 'decline_deviation', id: booking.id }
        : { type: 'consent_deviation', id: booking.id, body: { sampleIds: inDeviation.filter((s) => chosen.has(s.id)).map((s) => s.id) } },
      {
        onSuccess: () => {
          toast(
            declined.length === inDeviation.length
              ? `Not tested. Refund of ${formatINR(refundPaise)} started.`
              : declined.length
                ? `Thanks. Testing continues; ${formatINR(refundPaise)} refunded for the samples you declined.`
                : 'Thanks. Testing continues.',
          );
          onClose();
        },
      },
    );
  return (
    <Modal
      open
      onClose={onClose}
      title={decline ? 'Decline and get a refund?' : 'Choose the samples to test'}
      footer={
        <>
          <Button onClick={onClose} disabled={act.isPending}>
            Go back
          </Button>
          <Button
            variant={decline || chosen.size === 0 ? 'danger' : 'primary'}
            disabled={act.isPending}
            onClick={send}
          >
            {act.isPending
              ? 'Sending…'
              : decline || chosen.size === 0
                ? 'Decline and get refund'
                : `Test ${plural(chosen.size, 'sample')}`}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {inDeviation.map((sample) => (
          <div key={sample.id} className="rounded-[10px] border border-line p-3">
            {decline ? (
              <b className="text-[14px]">
                {sample.sampleRef} · {sampleTitle(sample)}
              </b>
            ) : (
              <Checkbox checked={chosen.has(sample.id)} onChange={(event) => toggle(sample.id, event.target.checked)}>
                <b>
                  {sample.sampleRef} · {sampleTitle(sample)}
                </b>
              </Checkbox>
            )}
            {sample.intake?.note ? <p className="mt-1 text-[13px] text-muted">{sample.intake.note}</p> : null}
          </div>
        ))}
      </div>
      <p className="mt-3 text-[14px]">
        {decline ? (
          <>
            None of these samples is tested. <b>You get a full refund of {formatINR(refundPaise)} for them.</b>
          </>
        ) : (
          <>
            The lab tests the samples you tick as they are, and their reports note the deviation.
            {declined.length ? (
              <>
                {' '}
                <b>
                  The other {plural(declined.length, 'sample')} {declined.length === 1 ? 'is' : 'are'} not tested; you get{' '}
                  {formatINR(refundPaise)} back for {declined.length === 1 ? 'it' : 'them'}.
                </b>
              </>
            ) : null}{' '}
            This cannot be undone.
          </>
        )}
      </p>
      <FormError>{act.isError ? errorMessage(act.error) : null}</FormError>
    </Modal>
  );
}

/** The buyer accepts the released report and closes the booking early (section 6.3), waiving the dispute window. */
function ConfirmSatisfiedDialog({ booking, onClose }: DialogProps) {
  const { toast } = useToast();
  const confirm = useConfirmSatisfied();
  const submit = () =>
    confirm.mutate(
      { id: booking.id },
      {
        onSuccess: () => {
          toast('Thanks — the booking is closed. You can still download the report and rate the lab.');
          onClose();
        },
        onError: (error) => toast(errorMessage(error), { tone: 'bad' }),
      },
    );
  return (
    <Modal
      open
      onClose={onClose}
      title="Confirm you’re satisfied?"
      footer={
        <>
          <Button onClick={onClose} disabled={confirm.isPending}>
            Go back
          </Button>
          <Button variant="primary" disabled={confirm.isPending} onClick={submit}>
            {confirm.isPending ? 'Closing…' : 'Confirm satisfied'}
          </Button>
        </>
      }
    >
      <p className="text-[14px]">
        This closes the booking now and tells the lab you’re happy with the report. You won’t be able to raise a dispute
        afterwards, but you can still download the report and rate the lab.
      </p>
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
        | 'confirm_satisfied'
        | 'clarify_dispute'
        | 'settle_dispute'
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
  const { open: openReport, isOpening } = useOpenReport();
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
    download_report: () => (released.length === 1 ? void openReport(released[0]!.id, 'download') : scrollToReports()),
    create_share_link: () => (released.length === 1 ? setDialog({ kind: 'share', reportId: released[0]!.id }) : scrollToReports()),
    raise_dispute: () => setDialog({ kind: 'raise_dispute' }),
    confirm_satisfied: () => setDialog({ kind: 'confirm_satisfied' }),
    clarify_dispute: () => setDialog({ kind: 'clarify_dispute' }),
    settle_dispute: () => setDialog({ kind: 'settle_dispute' }),
    rate: () => undefined,
    close_dispute: () => setDialog({ kind: 'close_dispute' }),
    clear_flags: () => setDialog({ kind: 'clear_flags' }),
    admin_cancel: () => setDialog({ kind: 'admin_cancel' }),
    process_refund: () => setDialog({ kind: 'process_refund' }),
  };

  /** Actions in progress, so their buttons can say so. */
  const busy: Partial<Record<JourneyAction, string>> = {
    ...(pay.isPending || pay.isSuccess ? { pay: 'Opening checkout…' } : {}),
    ...(released.length === 1 && isOpening(released[0]!.id) ? { download_report: 'Downloading…' } : {}),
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
        dialogs = <CheckInDialog booking={booking} onClose={close} />;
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
      case 'confirm_satisfied':
        dialogs = <ConfirmSatisfiedDialog booking={booking} onClose={close} />;
        break;
      case 'clarify_dispute':
        dialogs = <ClarifyDisputeDialog booking={booking} onClose={close} />;
        break;
      case 'settle_dispute':
        dialogs = <SettleDisputeDialog booking={booking} onClose={close} />;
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
