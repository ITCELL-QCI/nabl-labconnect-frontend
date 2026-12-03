import { describe, expect, it } from 'vitest';
import { auditActionLabel, auditChanges } from './audit';

describe('audit log wording', () => {
  it('words known actions and shows others as stored', () => {
    expect(auditActionLabel('lab.suspend')).toBe('Suspended a lab');
    expect(auditActionLabel('lab_bank_account.unverify')).toBe('Removed a bank account’s verified mark');
    expect(auditActionLabel('something.new')).toBe('something.new');
  });

  it('lists changed fields with before and after', () => {
    expect(
      auditChanges({
        before: { gstRateBps: 1800, paymentWindowHours: 48, note: null },
        after: { gstRateBps: 1200, paymentWindowHours: 48, note: 'x' },
      }),
    ).toEqual([
      { field: 'gstRateBps', before: '1800', after: '1200' },
      { field: 'note', before: '—', after: 'x' },
    ]);
  });

  it('treats a creation as everything new', () => {
    expect(auditChanges({ before: null, after: { status: 'active', tags: ['a'] } })).toEqual([
      { field: 'status', before: '—', after: 'active' },
      { field: 'tags', before: '—', after: '["a"]' },
    ]);
    expect(auditChanges({ before: null, after: null })).toEqual([]);
  });
});
