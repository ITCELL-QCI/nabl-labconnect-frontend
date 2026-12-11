import { describe, expect, it } from 'vitest';
import { DISPUTE_REASONS } from '@/contract';
import { messageAt, resolve } from '@/lib/form-testing';
import { DISPUTE_REASON_LABEL, clarifyDisputeResolver, settleDisputeResolver } from './forms';

describe('dispute reason labels (section 6.1)', () => {
  it('has a label for every reason and no stale ones', () => {
    expect(Object.keys(DISPUTE_REASON_LABEL).sort()).toEqual([...DISPUTE_REASONS].sort());
    expect(DISPUTE_REASON_LABEL.sample_details_incorrect).toBe('Sample details incorrect');
    expect(DISPUTE_REASON_LABEL.missing_test).toBe('Missing test');
    expect(DISPUTE_REASON_LABEL.wrong_test_performed).toBe('Wrong test performed');
  });
});

describe('lab dispute response forms (sections 7.1, 7.2)', () => {
  it('clarify needs a message', async () => {
    const ok = await resolve(clarifyDisputeResolver, { message: 'We re-ran the test; the value stands.' });
    expect(ok.errors).toEqual({});
    expect(ok.values).toEqual({ message: 'We re-ran the test; the value stands.' });
    const empty = await resolve(clarifyDisputeResolver, { message: '' });
    expect(messageAt(empty.errors, 'message')).toBeTruthy();
  });

  it('settle keeps a note, or sends none when the box is empty', async () => {
    const withNote = await resolve(settleDisputeResolver, { note: 'Reissued as version 2.' });
    expect(withNote.errors).toEqual({});
    expect(withNote.values).toEqual({ note: 'Reissued as version 2.' });
    const blank = await resolve(settleDisputeResolver, { note: '   ' });
    expect(blank.errors).toEqual({});
    expect(blank.values.note).toBeUndefined();
  });
});
