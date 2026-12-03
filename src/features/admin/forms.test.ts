import { describe, expect, it } from 'vitest';
import { messageAt, resolve } from '@/lib/form-testing';
import { adminCancelResolver, clearFlagsDefaults, clearFlagsResolver, suspendResolver, toClearFlagsBody } from './forms';

describe('clear flags form', () => {
  const flags = ['not_dispatched', 'accreditation'] as const;

  it('starts with every flag ticked and clears them all', async () => {
    const values = clearFlagsDefaults(flags);
    expect(values.selected).toEqual({ not_dispatched: true, accreditation: true });
    expect(toClearFlagsBody(values, flags)).toEqual({ flags: undefined, note: undefined });
    expect((await resolve(clearFlagsResolver(flags), values)).errors).toEqual({});
  });

  it('sends only the ticked flags, with the note', () => {
    expect(toClearFlagsBody({ selected: { not_dispatched: false, accreditation: true }, note: ' Buyer will continue. ' }, flags)).toEqual({
      flags: ['accreditation'],
      note: 'Buyer will continue.',
    });
  });

  it('refuses when nothing is ticked', async () => {
    const { errors } = await resolve(clearFlagsResolver(flags), { selected: {}, note: '' });
    expect(messageAt(errors, 'flags')).toBeDefined();
  });
});

describe('reason forms', () => {
  it('needs a reason to cancel or suspend', async () => {
    expect(messageAt((await resolve(adminCancelResolver, { reason: '  ' })).errors, 'reason')).toBe('Required');
    expect(messageAt((await resolve(suspendResolver, { reason: '' })).errors, 'reason')).toBe('Required');
    expect((await resolve(suspendResolver, { reason: 'NABL suspended the scope' })).values).toEqual({ reason: 'NABL suspended the scope' });
  });
});
