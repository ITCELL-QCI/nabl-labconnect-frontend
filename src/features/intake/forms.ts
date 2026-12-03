/**
 * The check-in form of Sample intake. The receiver types what the slip says and ticks five checks;
 * the outcome follows from those answers (PLAN A4):
 * - every check passed and the count is right: `accepted`, the booking goes to testing
 * - anything off: `deviation`, the booking waits for the buyer's consent
 * - "Reject sample": `rejected`, the buyer is refunded less the intake handling fee
 */
import type { Path } from 'react-hook-form';
import {
  INTAKE_CHECKS,
  recordIntakeBodySchema,
  type IntakeCheck,
  type IntakeOutcome,
  type RecordIntakeBody,
} from '@/contract';
import { contractResolver, numberOrUndefined, textOrNull } from '@/lib/forms';
import { plural } from '@/lib/format';

/** What the inputs hold. Names match the request body; the photos are uploaded first. */
export interface IntakeFormValues {
  confirmedCode: string;
  confirmedBatchNo: string;
  receivedCount: string;
  checklist: Record<IntakeCheck, boolean>;
  note: string;
  photos: File[];
}

export const INTAKE_DEFAULTS: IntakeFormValues = {
  confirmedCode: '',
  confirmedBatchNo: '',
  receivedCount: '',
  checklist: { seal: true, quantity: true, container: true, legible: true, condition: true },
  note: '',
  photos: [],
};

/** The checkbox text (the prototype's check-in form). */
export const INTAKE_CHECK_LABEL: Record<IntakeCheck, string> = {
  seal: 'Seal intact',
  quantity: 'Quantity enough for the tests',
  container: 'Container suitable',
  legible: 'Slip or marking legible',
  condition: 'No damage, leakage or temperature problem',
};

/** How a failed check is worded in the intake note. */
export const INTAKE_PROBLEM_LABEL: Record<IntakeCheck, string> = {
  seal: 'seal broken',
  quantity: 'quantity not enough',
  container: 'unsuitable container',
  legible: 'slip not legible',
  condition: 'damage or condition problem',
};

export const INTAKE_FIELDS = [
  'confirmedCode',
  'confirmedBatchNo',
  'receivedCount',
  'note',
  ...INTAKE_CHECKS.map((check) => `checklist.${check}` as const),
] as const satisfies readonly Path<IntakeFormValues>[];

/** Business errors the API answers about one input. */
export const INTAKE_ERROR_FIELDS = {
  BOOKING_CODE_MISMATCH: 'confirmedCode',
  BATCH_MISMATCH: 'confirmedBatchNo',
  COUNT_MISMATCH: 'receivedCount',
} as const satisfies Record<string, Path<IntakeFormValues>>;

/** Everything the receiver found wrong, worded for the intake note. Empty when all is well. */
export function intakeProblems(values: Pick<IntakeFormValues, 'checklist' | 'receivedCount'>, sampleCount: number): string[] {
  const problems: string[] = INTAKE_CHECKS.filter((check) => !values.checklist[check]).map(
    (check) => INTAKE_PROBLEM_LABEL[check],
  );
  const received = numberOrUndefined(values.receivedCount);
  if (received !== undefined && Number.isInteger(received) && received !== sampleCount) {
    problems.push(`${plural(received, 'container')} received, booking says ${sampleCount}`);
  }
  return problems;
}

/** The outcome the answers lead to. `reject` is the receiver's "Reject sample" choice. */
export function deriveIntakeOutcome(
  values: Pick<IntakeFormValues, 'checklist' | 'receivedCount'>,
  sampleCount: number,
  reject: boolean,
): IntakeOutcome {
  if (reject) return 'rejected';
  return intakeProblems(values, sampleCount).length ? 'deviation' : 'accepted';
}

/** "Intake found: seal broken; 2 containers received, booking says 3. <typed note>", or the typed note alone. */
export function intakeNote(problems: readonly string[], typed: string): string | undefined {
  const own = textOrNull(typed);
  const found = problems.length ? `Intake found: ${problems.join('; ')}.` : null;
  return [found, own].filter(Boolean).join(' ') || undefined;
}

export interface IntakeContext {
  sampleCount: number;
  reject: boolean;
}

export function toIntakeBody(values: IntakeFormValues, context: IntakeContext, photoFileIds: readonly string[] = []) {
  const outcome = deriveIntakeOutcome(values, context.sampleCount, context.reject);
  const problems = outcome === 'accepted' ? [] : intakeProblems(values, context.sampleCount);
  return {
    confirmedCode: values.confirmedCode,
    confirmedBatchNo: values.confirmedBatchNo,
    receivedCount: numberOrUndefined(values.receivedCount),
    checklist: { ...values.checklist },
    outcome,
    note: intakeNote(problems, values.note),
    photoFileIds: [...photoFileIds],
  };
}

/** The contract's rules for the check-in; the photo ids are added after upload. */
export function intakeResolver(context: IntakeContext) {
  return contractResolver(recordIntakeBodySchema, (values: IntakeFormValues) => toIntakeBody(values, context));
}

/**
 * The one rule the form adds to the contract (from the prototype): a sample is checked in only
 * with at least one photo of it. A rejection may go without one.
 */
export function photoProblem(outcome: IntakeOutcome, photoCount: number): string | null {
  return outcome !== 'rejected' && photoCount === 0 ? 'Take at least one photo of the sample before checking it in.' : null;
}

export function withPhotos(body: RecordIntakeBody, photoFileIds: readonly string[]): RecordIntakeBody {
  return { ...body, photoFileIds: [...photoFileIds] };
}
