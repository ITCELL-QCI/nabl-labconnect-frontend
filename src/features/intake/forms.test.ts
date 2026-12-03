import { describe, expect, it } from 'vitest';
import { messageAt, resolve } from '@/lib/form-testing';
import {
  INTAKE_DEFAULTS,
  deriveIntakeOutcome,
  intakeNote,
  intakeProblems,
  intakeResolver,
  photoProblem,
  toIntakeBody,
  type IntakeFormValues,
} from './forms';

const fine: IntakeFormValues = {
  ...INTAKE_DEFAULTS,
  confirmedCode: ' ls-24811 ',
  confirmedBatchNo: 'HT-2611-07',
  receivedCount: '3',
};

describe('intake outcome', () => {
  it('is accepted when every check passed and the count matches', () => {
    expect(intakeProblems(fine, 3)).toEqual([]);
    expect(deriveIntakeOutcome(fine, 3, false)).toBe('accepted');
  });

  it('is a deviation when a check failed or the count differs', () => {
    const sealBroken = { ...fine, checklist: { ...fine.checklist, seal: false } };
    expect(deriveIntakeOutcome(sealBroken, 3, false)).toBe('deviation');
    expect(deriveIntakeOutcome({ ...fine, receivedCount: '2' }, 3, false)).toBe('deviation');
    expect(intakeProblems({ ...sealBroken, receivedCount: '2' }, 3)).toEqual([
      'seal broken',
      '2 containers received, booking says 3',
    ]);
  });

  it('is rejected whenever the receiver rejects, whatever the checks say', () => {
    expect(deriveIntakeOutcome(fine, 3, true)).toBe('rejected');
  });

  it('ignores a count that is not a number yet (the schema reports it)', () => {
    expect(intakeProblems({ ...fine, receivedCount: '' }, 3)).toEqual([]);
    expect(intakeProblems({ ...fine, receivedCount: 'two' }, 3)).toEqual([]);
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
  it('builds the body the contract accepts for a clean check-in', async () => {
    const { values, errors } = await resolve(intakeResolver({ sampleCount: 3, reject: false }), fine);
    expect(errors).toEqual({});
    expect(values).toMatchObject({
      confirmedCode: 'LS-24811',
      confirmedBatchNo: 'HT-2611-07',
      receivedCount: 3,
      outcome: 'accepted',
      photoFileIds: [],
    });
  });

  it('writes the note of a deviation from the failed checks, so the contract’s “say what is wrong” is met', () => {
    const body = toIntakeBody({ ...fine, checklist: { ...fine.checklist, legible: false } }, { sampleCount: 3, reject: false });
    expect(body.outcome).toBe('deviation');
    expect(body.note).toBe('Intake found: slip not legible.');
  });

  it('asks for a note when the sample is rejected with nothing found', async () => {
    const { errors } = await resolve(intakeResolver({ sampleCount: 3, reject: true }), fine);
    expect(messageAt(errors, 'note')).toBe('Say what is wrong');
  });

  it('refuses a malformed booking code and a missing count', async () => {
    const { errors } = await resolve(intakeResolver({ sampleCount: 3, reject: false }), {
      ...fine,
      confirmedCode: 'LS-1',
      receivedCount: '',
    });
    expect(messageAt(errors, 'confirmedCode')).toBeDefined();
    expect(messageAt(errors, 'receivedCount')).toBe('Required');
  });
});

describe('photo rule', () => {
  it('needs a photo to check in, but not to reject', () => {
    expect(photoProblem('accepted', 0)).toMatch(/at least one photo/);
    expect(photoProblem('deviation', 0)).toMatch(/at least one photo/);
    expect(photoProblem('accepted', 1)).toBeNull();
    expect(photoProblem('rejected', 0)).toBeNull();
  });
});
