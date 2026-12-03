import { describe, expect, it } from 'vitest';
import {
  formatBps,
  formatDate,
  formatDateTime,
  formatDateTimeLong,
  formatFileSize,
  formatINR,
  plural,
  timeLeft,
} from './format';

describe('formatINR', () => {
  it('formats whole rupees without decimals', () => {
    expect(formatINR(0)).toBe('₹0');
    expect(formatINR(100)).toBe('₹1');
    expect(formatINR(180000)).toBe('₹1,800');
  });

  it('uses Indian digit grouping (lakh, crore)', () => {
    expect(formatINR(12345600)).toBe('₹1,23,456');
    expect(formatINR(1234567800)).toBe('₹1,23,45,678');
    expect(formatINR(100000000000)).toBe('₹1,00,00,00,000');
  });

  it('shows paise only when they are not zero', () => {
    expect(formatINR(218772)).toBe('₹2,187.72');
    expect(formatINR(5)).toBe('₹0.05');
    expect(formatINR(150)).toBe('₹1.50');
  });

  it('can force two decimals', () => {
    expect(formatINR(180000, { paise: true })).toBe('₹1,800.00');
  });

  it('handles negative amounts and the signed option', () => {
    expect(formatINR(-40000)).toBe('−₹400');
    expect(formatINR(40000, { signed: true })).toBe('+₹400');
    expect(formatINR(-40050, { signed: true })).toBe('−₹400.50');
    expect(formatINR(0, { signed: true })).toBe('₹0');
  });

  it('refuses fractional paise', () => {
    expect(() => formatINR(10.5)).toThrow(TypeError);
    expect(() => formatINR(Number.NaN)).toThrow(TypeError);
  });
});

describe('formatBps', () => {
  it('formats basis points as a percentage', () => {
    expect(formatBps(1800)).toBe('18%');
    expect(formatBps(300)).toBe('3%');
    expect(formatBps(250)).toBe('2.5%');
    expect(formatBps(125)).toBe('1.25%');
    expect(formatBps(0)).toBe('0%');
  });
});

describe('dates in Asia/Kolkata', () => {
  it('formats a date', () => {
    expect(formatDate('2026-12-01T10:00:00+05:30')).toBe('1 Dec 2026');
  });

  it('uses Asia/Kolkata, not UTC, for the day', () => {
    // 20:00 UTC on 30 Nov is 01:30 on 1 Dec in India.
    expect(formatDate('2026-11-30T20:00:00Z')).toBe('1 Dec 2026');
    expect(formatDateTime('2026-11-30T20:00:00Z')).toBe('1 Dec, 1:30 am');
  });

  it('reads a calendar date (YYYY-MM-DD) as an Indian date', () => {
    expect(formatDate('2026-12-04')).toBe('4 Dec 2026');
    expect(formatDate('2027-01-01')).toBe('1 Jan 2027');
  });

  it('formats a date and time with a 12-hour clock', () => {
    expect(formatDateTime('2026-12-01T10:00:00+05:30')).toBe('1 Dec, 10:00 am');
    expect(formatDateTime('2026-12-03T17:05:00+05:30')).toBe('3 Dec, 5:05 pm');
    expect(formatDateTime('2026-12-03T00:15:00+05:30')).toBe('3 Dec, 12:15 am');
    expect(formatDateTime('2026-12-03T12:00:00+05:30')).toBe('3 Dec, 12:00 pm');
  });

  it('formats the long form with the weekday', () => {
    expect(formatDateTimeLong('2026-12-01T10:00:00+05:30')).toBe('Tue, 1 Dec, 10:00 am');
  });

  it('accepts Date objects and epoch milliseconds', () => {
    const at = Date.parse('2026-12-01T10:00:00+05:30');
    expect(formatDate(new Date(at))).toBe('1 Dec 2026');
    expect(formatDate(at)).toBe('1 Dec 2026');
  });

  it('shows a dash for missing or invalid input', () => {
    expect(formatDate(null)).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDateTime('')).toBe('—');
    expect(formatDateTime('not a date')).toBe('—');
  });
});

describe('timeLeft', () => {
  const now = Date.parse('2026-12-01T10:00:00+05:30');
  const HOUR = 3_600_000;
  const MIN = 60_000;

  it('says overdue at or after the deadline', () => {
    expect(timeLeft(now, now)).toBe('overdue');
    expect(timeLeft(now - MIN, now)).toBe('overdue');
  });

  it('shows minutes under an hour', () => {
    expect(timeLeft(now + 12 * MIN, now)).toBe('12 min left');
    expect(timeLeft(now + 30_000, now)).toBe('0 min left');
  });

  it('shows hours and minutes under 48 hours', () => {
    expect(timeLeft(now + 3 * HOUR, now)).toBe('3 h 0 min left');
    expect(timeLeft(now + 5 * HOUR + 30 * MIN, now)).toBe('5 h 30 min left');
    expect(timeLeft(now + 47 * HOUR + 59 * MIN, now)).toBe('47 h 59 min left');
  });

  it('shows whole days from 48 hours', () => {
    expect(timeLeft(now + 48 * HOUR, now)).toBe('2 days left');
    expect(timeLeft(now + 13 * 24 * HOUR + 5 * HOUR, now)).toBe('13 days left');
  });

  it('accepts ISO strings', () => {
    expect(timeLeft('2026-12-01T13:00:00+05:30', '2026-12-01T10:00:00+05:30')).toBe('3 h 0 min left');
  });

  it('shows a dash when the deadline is missing', () => {
    expect(timeLeft(null, now)).toBe('—');
  });
});

describe('small helpers', () => {
  it('pluralises', () => {
    expect(plural(1, 'sample')).toBe('1 sample');
    expect(plural(3, 'sample')).toBe('3 samples');
    expect(plural(2, 'batch', 'batches')).toBe('2 batches');
  });

  it('formats file sizes', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(482 * 1024)).toBe('482 KB');
    expect(formatFileSize(1.4 * 1024 * 1024)).toBe('1.4 MB');
  });
});

describe('times of day, day steps and countdowns', () => {
  it('words a wall-clock time', async () => {
    const { formatTimeOfDay } = await import('./format');
    expect(formatTimeOfDay('10:00')).toBe('10 am');
    expect(formatTimeOfDay('13:30')).toBe('1:30 pm');
    expect(formatTimeOfDay('00:00')).toBe('12 am');
    expect(formatTimeOfDay('12:00')).toBe('12 pm');
    expect(formatTimeOfDay('')).toBe('—');
  });

  it('steps a calendar date by days', async () => {
    const { addDays } = await import('./format');
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('counts a hold down in minutes and seconds', async () => {
    const { formatCountdown } = await import('./format');
    const now = Date.parse('2026-12-01T10:00:00+05:30');
    expect(formatCountdown(now + 14 * 60_000 + 5_000, now)).toBe('14:05');
    expect(formatCountdown(now + 59_400, now)).toBe('1:00');
    expect(formatCountdown(now - 1, now)).toBe('0:00');
  });
});
