import { describe, expect, it } from 'vitest';
import { settingsSchema, type Settings } from '@/contract';
import { messageAt, resolve } from '@/lib/form-testing';
import { changedLabels, settingsDefaults, settingsResolver, toSettingsBody } from './settings';

const SETTINGS: Settings = settingsSchema.parse({
  gstRateBps: 1800,
  platformFeeRateBps: 250,
  commissionRateBps: 800,
  cancellationFeeRateBps: 1000,
  intakeHandlingFeeRateBps: 500,
  labResponseWorkingHours: 4,
  counterResponseHours: 24,
  paymentWindowHours: 48,
  disputeWindowDays: 15,
  notDispatchedFlagDays: 3,
  notArrivedFlagWorkingDays: 2,
  slotHoldMinutes: 15,
  sweepIntervalMinutes: 5,
  labApplicationTemplateFileId: null,
});

describe('settings form', () => {
  it('shows rates as percentages and timers as numbers', () => {
    const values = settingsDefaults(SETTINGS);
    expect(values.gstRateBps).toBe('18');
    expect(values.platformFeeRateBps).toBe('2.5');
    expect(values.paymentWindowHours).toBe('48');
    expect(values.labApplicationTemplateFileId).toBeNull();
  });

  it('sends every setting back unchanged when nothing was edited', async () => {
    const { values, errors } = await resolve(settingsResolver, settingsDefaults(SETTINGS));
    expect(errors).toEqual({});
    expect(values).toEqual(SETTINGS);
  });

  it('turns percentages into basis points', () => {
    const body = toSettingsBody({ ...settingsDefaults(SETTINGS), gstRateBps: '12.5', commissionRateBps: '0' });
    expect(body.gstRateBps).toBe(1250);
    expect(body.commissionRateBps).toBe(0);
  });

  it('words rate errors in percent', async () => {
    const { errors } = await resolve(settingsResolver, {
      ...settingsDefaults(SETTINGS),
      gstRateBps: '101',
      platformFeeRateBps: 'abc',
      commissionRateBps: '',
    });
    expect(messageAt(errors, 'gstRateBps')).toBe('At most 100%');
    expect(messageAt(errors, 'platformFeeRateBps')).toBe('Enter a percentage, e.g. 18 or 2.5');
    expect(messageAt(errors, 'commissionRateBps')).toBe('Enter a percentage, e.g. 18 or 2.5');
  });

  it('keeps the contract limits on timers', async () => {
    const { errors } = await resolve(settingsResolver, {
      ...settingsDefaults(SETTINGS),
      paymentWindowHours: '0',
      disputeWindowDays: '91',
      slotHoldMinutes: '',
    });
    expect(messageAt(errors, 'paymentWindowHours')).toBe('Must be 1 or more');
    expect(messageAt(errors, 'disputeWindowDays')).toBe('Must be 90 or less');
    expect(messageAt(errors, 'slotHoldMinutes')).toBe('Required');
  });

  it('names what changed', () => {
    expect(changedLabels(SETTINGS, { ...SETTINGS, gstRateBps: 1200, disputeWindowDays: 10 })).toEqual(['GST', 'Dispute window after release']);
    expect(changedLabels(SETTINGS, SETTINGS)).toEqual([]);
  });
});
