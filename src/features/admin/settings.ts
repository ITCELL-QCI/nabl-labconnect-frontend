/**
 * The admin's settings form: rates typed as percentages, timers as whole numbers, and the lab
 * application PDF template. Pure, so it is unit tested without a browser.
 */
import type { FieldErrors, Resolver } from 'react-hook-form';
import { settingsSchema, type Settings } from '@/contract';
import { contractResolver, numberOrUndefined } from '@/lib/forms';
import { bpsToPercent, percentToBps } from '@/lib/percent';

export const RATE_FIELDS = [
  'gstRateBps',
  'platformFeeRateBps',
  'commissionRateBps',
  'cancellationFeeRateBps',
  'intakeHandlingFeeRateBps',
] as const;
export type RateField = (typeof RATE_FIELDS)[number];

export const TIMER_FIELDS = [
  'labResponseWorkingHours',
  'counterResponseHours',
  'paymentWindowHours',
  'disputeWindowDays',
  'notDispatchedFlagDays',
  'notArrivedFlagWorkingDays',
  'slotHoldMinutes',
  'sweepIntervalMinutes',
] as const;
export type TimerField = (typeof TIMER_FIELDS)[number];

export const RATE_LABEL: Record<RateField, { label: string; hint: string }> = {
  gstRateBps: { label: 'GST', hint: 'On the tests amount and on the platform fee.' },
  platformFeeRateBps: { label: 'Platform fee', hint: 'Of the tests amount, paid by the buyer.' },
  commissionRateBps: { label: 'Commission', hint: 'Of the tests amount, kept from the lab’s share.' },
  cancellationFeeRateBps: { label: 'Cancellation fee', hint: 'Of the total paid, kept when the buyer cancels after paying.' },
  intakeHandlingFeeRateBps: { label: 'Intake handling fee', hint: 'Of the total paid, kept when a sample is rejected at intake.' },
};

export const TIMER_LABEL: Record<TimerField, { label: string; unit: string }> = {
  labResponseWorkingHours: { label: 'Lab reply time', unit: 'working hours' },
  counterResponseHours: { label: 'Buyer’s time to answer a proposal', unit: 'hours' },
  paymentWindowHours: { label: 'Payment window', unit: 'hours' },
  disputeWindowDays: { label: 'Dispute window after release', unit: 'days' },
  notDispatchedFlagDays: { label: 'Flag “sample not sent” after the slot date', unit: 'days' },
  notArrivedFlagWorkingDays: { label: 'Flag “sample not received” after the expected arrival', unit: 'working days' },
  slotHoldMinutes: { label: 'Slot hold while booking', unit: 'minutes' },
  sweepIntervalMinutes: { label: 'Timer check interval', unit: 'minutes' },
};

/** What the inputs hold: percentages and numbers as typed, and the template's file id. */
export type SettingsFormValues = Record<RateField | TimerField, string> & {
  labApplicationTemplateFileId: string | null;
};

export function settingsDefaults(settings: Settings): SettingsFormValues {
  const values = { labApplicationTemplateFileId: settings.labApplicationTemplateFileId } as SettingsFormValues;
  for (const field of RATE_FIELDS) values[field] = bpsToPercent(settings[field]);
  for (const field of TIMER_FIELDS) values[field] = String(settings[field]);
  return values;
}

/** The `PUT /admin/settings` body: every setting, rates in basis points. */
export function toSettingsBody(values: SettingsFormValues): Record<keyof Settings, unknown> {
  const body = { labApplicationTemplateFileId: values.labApplicationTemplateFileId } as Record<keyof Settings, unknown>;
  for (const field of RATE_FIELDS) body[field] = percentToBps(values[field]);
  for (const field of TIMER_FIELDS) body[field] = numberOrUndefined(values[field]);
  return body;
}

/** The schema speaks basis points; the form speaks percentages. */
export function rateMessage(type: string | undefined): string {
  if (type === 'too_big') return 'At most 100%';
  return 'Enter a percentage, e.g. 18 or 2.5';
}

const inner = contractResolver(settingsSchema, toSettingsBody);

/** Validates with the contract's settings schema; messages on the rate inputs are worded in percent. */
export const settingsResolver: Resolver<SettingsFormValues, unknown, Settings> = async (values, context, options) => {
  const result = await inner(values, context, options);
  const errors = result.errors as FieldErrors<SettingsFormValues>;
  for (const field of RATE_FIELDS) {
    const error = errors[field];
    if (error) errors[field] = { ...error, message: rateMessage(error.type as string | undefined) };
  }
  return result;
};

/** The settings that changed, for the confirmation toast: "GST, Payment window". */
export function changedLabels(before: Settings, after: Settings): string[] {
  const labels: string[] = [];
  for (const field of RATE_FIELDS) if (before[field] !== after[field]) labels.push(RATE_LABEL[field].label);
  for (const field of TIMER_FIELDS) if (before[field] !== after[field]) labels.push(TIMER_LABEL[field].label);
  if (before.labApplicationTemplateFileId !== after.labApplicationTemplateFileId) labels.push('Application template');
  return labels;
}
