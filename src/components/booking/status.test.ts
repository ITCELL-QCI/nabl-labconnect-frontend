import { describe, expect, it } from 'vitest';
import { BOOKING_STATUSES } from '@/contract';
import { BOOKING_STATUS_META, STAGES, isActiveStatus, isExitStatus, stageOf, statusLabel } from './status';

describe('booking status meta', () => {
  it('has the seven prototype stages', () => {
    expect(STAGES).toEqual(['Requested', 'Accepted', 'Paid', 'Sent', 'At lab', 'Testing', 'Report']);
  });

  it('covers every contract status with a label and a valid stage', () => {
    for (const status of BOOKING_STATUSES) {
      expect(BOOKING_STATUS_META[status].label.length).toBeGreaterThan(0);
      expect(stageOf(status)).toBeGreaterThanOrEqual(0);
      expect(stageOf(status)).toBeLessThan(STAGES.length);
    }
  });

  it('uses the stage reached for exits', () => {
    expect(isExitStatus('CANCELLED')).toBe(true);
    expect(stageOf('CANCELLED', 'PAID')).toBe(2);
    expect(stageOf('INTAKE_REJECTED', 'DEVIATION_PENDING')).toBe(4);
    expect(stageOf('EXPIRED')).toBe(0);
    expect(stageOf('IN_TESTING', 'PAID')).toBe(5);
  });

  it('words a deviation differently for the buyer', () => {
    expect(statusLabel('DEVIATION_PENDING', 'buyer')).toBe('Needs your consent');
    expect(statusLabel('DEVIATION_PENDING', 'lab')).toBe('Awaiting buyer consent');
  });

  it('knows which statuses are still active', () => {
    expect(isActiveStatus('PAID')).toBe(true);
    expect(isActiveStatus('CLOSED')).toBe(false);
    expect(isActiveStatus('WITHDRAWN')).toBe(false);
  });
});
