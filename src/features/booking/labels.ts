/** Wording for the contract's enum values on the booking screens (from the prototype). */
import type {
  BookingFlag,
  BookingSlot,
  CancelledBy,
  DispatchMode,
  HazardClass,
  IntakeOutcome,
  PaymentMethod,
  RefundTrigger,
  RejectReason,
  SlotLabel,
} from '@/contract';
import { formatTimeOfDay } from '@/lib/format';

export const HAZARD_LABEL: Record<HazardClass, string> = {
  none: 'None',
  flammable: 'Flammable',
  corrosive: 'Corrosive',
  toxic: 'Toxic',
  other: 'Other',
};

/** Who brings the sample, as shown on the booking page. */
export const DISPATCH_MODE_LABEL: Record<DispatchMode, string> = {
  in_person: 'Buyer, in person',
  courier: 'Buyer’s own courier',
};

/** The same choice as the buyer sees it on the booking form. */
export const DISPATCH_MODE_CHOICE: Record<DispatchMode, string> = {
  courier: 'My courier',
  in_person: 'Drop in person',
};

export const SLOT_NAME: Record<SlotLabel, string> = { morning: 'Morning', afternoon: 'Afternoon' };

/** "Morning, 10 am to 1 pm". */
export function slotText(slot: Pick<BookingSlot, 'label' | 'startTime' | 'endTime'>): string {
  return `${SLOT_NAME[slot.label]}, ${formatTimeOfDay(slot.startTime)} to ${formatTimeOfDay(slot.endTime)}`;
}

export const FLAG_LABEL: Record<BookingFlag, string> = {
  not_arrived: 'Sample not received',
  not_dispatched: 'Sample not sent',
  accreditation: 'Lab accreditation changed',
};

export const REJECT_REASON_LABEL: Record<RejectReason, string> = {
  no_capacity: 'No capacity on the requested date',
  not_applicable: 'Test not applicable to this sample',
  insufficient_info: 'Not enough information',
  hazardous: 'Hazardous sample we cannot handle',
  equipment_down: 'Equipment under maintenance',
  other: 'Other',
};

export const CANCELLED_BY_LABEL: Record<CancelledBy, string> = {
  buyer: 'the buyer',
  lab: 'the lab',
  admin: 'Lab Connect',
  system: 'Lab Connect (payment deadline passed)',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  upi: 'UPI',
  card: 'card',
  netbanking: 'net banking',
  neft_rtgs: 'NEFT/RTGS',
};

export const REFUND_TRIGGER_LABEL: Record<RefundTrigger, string> = {
  buyer_cancel: 'buyer cancelled before sending the sample',
  lab_cancel: 'lab cancelled (full refund)',
  intake_rejected: 'sample rejected at intake',
  admin_cancel: 'cancelled by Lab Connect (full refund)',
  unapplied_payment: 'a payment the booking could not take (full refund)',
};

export const INTAKE_OUTCOME_LABEL: Record<IntakeOutcome, string> = {
  accepted: 'Accepted',
  deviation: 'Accepted with deviation',
  rejected: 'Rejected',
};
