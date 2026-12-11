/**
 * The check-in form of Sample intake. The receiver types the booking ID from a slip, then checks
 * each accepted sample: five checks, the lab's own sample ID and a note. Each sample's outcome
 * follows from those answers (PLAN A4):
 * - every check passed: `accepted`, the sample goes to testing
 * - anything off: `deviation`, the sample waits for the buyer's consent
 * - "Reject this sample": `rejected`, the sample is refunded in full
 */
import type { Path } from 'react-hook-form';
import {
  INTAKE_CHECKS,
  recordIntakeBodySchema,
  type IntakeCheck,
  type IntakeOutcome,
  type RecordIntakeBody,
} from '@/contract';
import { contractResolver, textOrNull } from '@/lib/forms';

/** What the inputs hold for one sample. Names match the request body. */
export interface IntakeSampleValues {
  sampleId: string;
  checklist: Record<IntakeCheck, boolean>;
  /** The receiver's "Reject this sample". */
  reject: boolean;
  labSampleId: string;
  note: string;
}

/** What the inputs hold. Names match the request body; the photos are uploaded first. */
export interface IntakeFormValues {
  confirmedCode: string;
  /** One entry per sample being checked in, in sample order. */
  samples: IntakeSampleValues[];
  note: string;
  photos: File[];
}

export const ALL_CHECKS_PASSED: Record<IntakeCheck, boolean> = {
  seal: true,
  quantity: true,
  container: true,
  legible: true,
  condition: true,
};

/** Every check ticked, nothing rejected. */
export function intakeDefaults(sampleIds: readonly string[]): IntakeFormValues {
  return {
    confirmedCode: '',
    samples: sampleIds.map((sampleId) => ({ sampleId, checklist: { ...ALL_CHECKS_PASSED }, reject: false, labSampleId: '', note: '' })),
    note: '',
    photos: [],
  };
}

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

/** The inputs an API validation message can land on, for `count` samples. */
export function intakeFields(count: number): Path<IntakeFormValues>[] {
  const fields: Path<IntakeFormValues>[] = ['confirmedCode', 'note'];
  for (let index = 0; index < count; index += 1) {
    fields.push(`samples.${index}.note`, `samples.${index}.labSampleId`);
    for (const check of INTAKE_CHECKS) fields.push(`samples.${index}.checklist.${check}`);
  }
  return fields;
}

/** Business errors the API answers about one input. */
export const INTAKE_ERROR_FIELDS = {
  BOOKING_CODE_MISMATCH: 'confirmedCode',
} as const satisfies Record<string, Path<IntakeFormValues>>;

/** Everything the receiver found wrong with one sample, worded for its note. Empty when all is well. */
export function intakeProblems(values: Pick<IntakeSampleValues, 'checklist'>): string[] {
  return INTAKE_CHECKS.filter((check) => !values.checklist[check]).map((check) => INTAKE_PROBLEM_LABEL[check]);
}

/** The outcome one sample's answers lead to. */
export function deriveIntakeOutcome(values: Pick<IntakeSampleValues, 'checklist' | 'reject'>): IntakeOutcome {
  if (values.reject) return 'rejected';
  return intakeProblems(values).length ? 'deviation' : 'accepted';
}

/** "Intake found: seal broken; slip not legible. <typed note>", or the typed note alone. */
export function intakeNote(problems: readonly string[], typed: string): string | undefined {
  const own = textOrNull(typed);
  const found = problems.length ? `Intake found: ${problems.join('; ')}.` : null;
  return [found, own].filter(Boolean).join(' ') || undefined;
}

export function toIntakeBody(values: IntakeFormValues, photoFileIds: readonly string[] = []) {
  return {
    confirmedCode: values.confirmedCode,
    samples: values.samples.map((sample) => {
      const outcome = deriveIntakeOutcome(sample);
      const problems = outcome === 'accepted' ? [] : intakeProblems(sample);
      return {
        sampleId: sample.sampleId,
        outcome,
        checklist: { ...sample.checklist },
        labSampleId: outcome === 'rejected' ? undefined : (textOrNull(sample.labSampleId) ?? undefined),
        note: intakeNote(problems, sample.note),
      };
    }),
    note: textOrNull(values.note) ?? undefined,
    photoFileIds: [...photoFileIds],
  };
}

/** The contract's rules for the check-in; the photo ids are added after upload. */
export const intakeResolver = contractResolver(recordIntakeBodySchema, (values: IntakeFormValues) => toIntakeBody(values));

/** How many samples end up with each outcome. */
export function outcomeCounts(outcomes: readonly IntakeOutcome[]): Record<IntakeOutcome, number> {
  const counts: Record<IntakeOutcome, number> = { accepted: 0, deviation: 0, rejected: 0 };
  for (const outcome of outcomes) counts[outcome] += 1;
  return counts;
}

/**
 * The one rule the form adds to the contract (from the prototype): samples are checked in only
 * with at least one photo. Rejecting every sample may go without one.
 */
export function photoProblem(outcomes: readonly IntakeOutcome[], photoCount: number): string | null {
  return outcomes.some((outcome) => outcome !== 'rejected') && photoCount === 0
    ? 'Take at least one photo of the samples before checking them in.'
    : null;
}

export function withPhotos(body: RecordIntakeBody, photoFileIds: readonly string[]): RecordIntakeBody {
  return { ...body, photoFileIds: [...photoFileIds] };
}
