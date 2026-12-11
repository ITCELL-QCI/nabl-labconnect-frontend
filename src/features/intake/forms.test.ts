import { describe, expect, it } from 'vitest';
import { messageAt, resolve } from '@/lib/form-testing';
import {
  deriveIntakeOutcome,
  intakeDefaults,
  intakeFields,
  intakeNote,
  intakeProblems,
  intakeResolver,
  outcomeCounts,
  photoProblem,
  toIntakeBody,
  type IntakeFormValues,
} from './forms';

const S1 = '00000000-0000-4000-8000-000000000001';
const S2 = '00000000-0000-4000-8000-000000000002';

const fine: IntakeFormValues = { ...intakeDefaults([S1, S2]), confirmedCode: ' ls-24811 ' };

function withSample(index: number, patch: Partial<IntakeFormValues['samples'][number]>): IntakeFormValues {
  return { ...fine, samples: fine.samples.map((sample, i) => (i === index ? { ...sample, ...patch } : sample)) };
}

describe('intake outcome', () => {
  it('is accepted when every check passed', () => {
    expect(intakeProblems(fine.samples[0]!)).toEqual([]);
    expect(deriveIntakeOutcome(fine.samples[0]!)).toBe('accepted');
  });

  it('is a deviation when a check failed', () => {
    const sealBroken = { ...fine.samples[0]!, checklist: { ...fine.samples[0]!.checklist, seal: false, legible: false } };
    expect(deriveIntakeOutcome(sealBroken)).toBe('deviation');
    expect(intakeProblems(sealBroken)).toEqual(['seal broken', 'slip not legible']);
  });

  it('is rejected whenever the receiver rejects, whatever the checks say', () => {
    expect(deriveIntakeOutcome({ ...fine.samples[0]!, reject: true })).toBe('rejected');
  });

  it('counts the outcomes', () => {
    expect(outcomeCounts(['accepted', 'rejected', 'accepted'])).toEqual({ accepted: 2, deviation: 0, rejected: 1 });
  });
});

describe('intake note', () => {
  it('starts with what was found, then the receiver’s own words', () => {
    expect(intakeNote(['seal broken'], ' Tape replaced in transit. ')).toBe('Intake found: seal broken. Tape replaced in transit.');
    expect(intakeNote([], 'All good')).toBe('All good');
    expect(intakeNote([], '  ')).toBeUndefined();
  });
});

describe('intake body', () => {
  it('builds the body the contract accepts for a clean check-in, one finding per sample', async () => {
    const { values, errors } = await resolve(intakeResolver, withSample(0, { labSampleId: ' DML/24/118 ' }));
    expect(errors).toEqual({});
    expect(values).toMatchObject({
      confirmedCode: 'LS-24811',
      samples: [
        { sampleId: S1, outcome: 'accepted', labSampleId: 'DML/24/118' },
        { sampleId: S2, outcome: 'accepted', labSampleId: undefined },
      ],
      photoFileIds: [],
    });
  });

  it('writes the note of a deviation from the failed checks, so the contract’s “say what is wrong” is met', () => {
    const body = toIntakeBody(withSample(1, { checklist: { ...fine.samples[1]!.checklist, legible: false } }));
    expect(body.samples[0]!.outcome).toBe('accepted');
    expect(body.samples[1]).toMatchObject({ outcome: 'deviation', note: 'Intake found: slip not legible.' });
  });

  it('drops the lab sample ID of a rejected sample', () => {
    const body = toIntakeBody(withSample(0, { reject: true, labSampleId: 'X-1', note: 'Leaking' }));
    expect(body.samples[0]).toMatchObject({ outcome: 'rejected', labSampleId: undefined, note: 'Leaking' });
  });

  it('asks for a note when a sample is rejected with nothing found', async () => {
    const { errors } = await resolve(intakeResolver, withSample(1, { reject: true }));
    expect(messageAt(errors, 'samples.1.note')).toBe('Say what is wrong');
  });

  it('refuses a malformed booking code', async () => {
    const { errors } = await resolve(intakeResolver, { ...fine, confirmedCode: 'LS-1' });
    expect(messageAt(errors, 'confirmedCode')).toBeDefined();
  });

  it('lists the inputs a server message can land on', () => {
    expect(intakeFields(1)).toEqual(
      expect.arrayContaining(['confirmedCode', 'note', 'samples.0.note', 'samples.0.labSampleId', 'samples.0.checklist.seal']),
    );
  });
});

describe('photo rule', () => {
  it('needs a photo to check in, but not to reject every sample', () => {
    expect(photoProblem(['accepted'], 0)).toMatch(/at least one photo/);
    expect(photoProblem(['rejected', 'deviation'], 0)).toMatch(/at least one photo/);
    expect(photoProblem(['accepted'], 1)).toBeNull();
    expect(photoProblem(['rejected', 'rejected'], 0)).toBeNull();
  });
});
