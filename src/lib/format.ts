/**
 * Formatters shared by every screen.
 * Money is always integer paise; dates are always shown in Asia/Kolkata.
 * Output is assembled from Intl parts so the server and the browser render the same text.
 */

export const TIME_ZONE = 'Asia/Kolkata';
const EM_DASH = '—';

const HOUR = 3_600_000;
const MINUTE = 60_000;

/* ---------- money ---------- */

const groupIndian = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export interface FormatInrOptions {
  /** Show a leading + on positive amounts (price adjustments). */
  signed?: boolean;
  /** Always show two decimals, even for whole rupees. */
  paise?: boolean;
}

/**
 * INR from integer paise with Indian digit grouping: 12345600 -> "₹1,23,456".
 * Paise are shown only when they are not zero (or when `paise` is set): 218772 -> "₹2,187.72".
 * Throws on a non-integer, because money in this app is never fractional paise.
 */
export function formatINR(paise: number, options: FormatInrOptions = {}): string {
  if (!Number.isSafeInteger(paise)) {
    throw new TypeError(`formatINR expects integer paise, got ${paise}`);
  }
  const abs = Math.abs(paise);
  const rupees = Math.trunc(abs / 100);
  const rest = abs % 100;
  const sign = paise < 0 ? '−' : options.signed && paise > 0 ? '+' : '';
  const decimals = rest !== 0 || options.paise ? '.' + String(rest).padStart(2, '0') : '';
  return `${sign}₹${groupIndian.format(rupees)}${decimals}`;
}

/** A rate in basis points as a percentage: 1800 -> "18%", 250 -> "2.5%". */
export function formatBps(bps: number): string {
  if (!Number.isSafeInteger(bps)) {
    throw new TypeError(`formatBps expects integer basis points, got ${bps}`);
  }
  const whole = Math.trunc(bps / 100);
  const rest = Math.abs(bps % 100);
  if (rest === 0) return `${whole}%`;
  return `${whole}.${String(rest).padStart(2, '0').replace(/0$/, '')}%`;
}

/* ---------- dates ---------- */

export type DateInput = Date | string | number | null | undefined;

const partsFormat = new Intl.DateTimeFormat('en-IN', {
  timeZone: TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === '') return null;
  // A contract calendar date (YYYY-MM-DD) is read in Asia/Kolkata, not UTC.
  const date =
    typeof value === 'string' && DATE_ONLY.test(value) ? new Date(`${value}T00:00:00+05:30`) : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parts(date: Date) {
  const out: Record<string, string> = {};
  for (const part of partsFormat.formatToParts(date)) out[part.type] = part.value;
  return {
    weekday: out.weekday,
    day: out.day,
    month: out.month,
    year: out.year,
    hour: out.hour,
    minute: out.minute,
    dayPeriod: (out.dayPeriod ?? '').toLowerCase().replace(/\./g, ''),
  };
}

const isoDayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' });

/** The calendar date in Asia/Kolkata as `YYYY-MM-DD`, the form the API uses for dates. */
export function todayInKolkata(now: DateInput = Date.now()): string {
  return isoDayFormat.format(toDate(now) ?? new Date());
}

/** Whole days from one `YYYY-MM-DD` date to another; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** "1 Dec 2026". Missing or invalid input gives "—". */
export function formatDate(value: DateInput): string {
  const date = toDate(value);
  if (!date) return EM_DASH;
  const p = parts(date);
  return `${p.day} ${p.month} ${p.year}`;
}

/** "1 Dec, 10:00 am". Missing or invalid input gives "—". */
export function formatDateTime(value: DateInput): string {
  const date = toDate(value);
  if (!date) return EM_DASH;
  const p = parts(date);
  return `${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/** "Tue, 1 Dec, 10:00 am". Missing or invalid input gives "—". */
export function formatDateTimeLong(value: DateInput): string {
  const date = toDate(value);
  if (!date) return EM_DASH;
  const p = parts(date);
  return `${p.weekday}, ${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod}`;
}

/**
 * Time remaining until a deadline, worded as in the prototype:
 * "3 days left" from 48 hours up, then "5 h 30 min left", "12 min left", and "overdue" once passed.
 */
export function timeLeft(deadline: DateInput, now: DateInput = Date.now()): string {
  const end = toDate(deadline);
  const start = toDate(now);
  if (!end || !start) return EM_DASH;
  const diff = end.getTime() - start.getTime();
  if (diff <= 0) return 'overdue';
  const hours = Math.floor(diff / HOUR);
  if (hours >= 48) return `${Math.floor(hours / 24)} days left`;
  const minutes = Math.floor((diff % HOUR) / MINUTE);
  return `${hours ? `${hours} h ` : ''}${minutes} min left`;
}

/* ---------- small helpers ---------- */

/** "1 sample", "2 samples". */
export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

/** File size for upload rows: "482 KB", "1.4 MB". */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** A contract wall-clock time (`HH:MM`, 24 h) as people say it: "10:00" -> "10 am", "13:30" -> "1:30 pm". */
export function formatTimeOfDay(value: string | null | undefined): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value ?? '');
  if (!match) return EM_DASH;
  const hour = Number(match[1]);
  const minutes = match[2];
  const period = hour < 12 ? 'am' : 'pm';
  const shown = hour % 12 === 0 ? 12 : hour % 12;
  return `${shown}${minutes === '00' ? '' : `:${minutes}`} ${period}`;
}

/** A `YYYY-MM-DD` date moved by whole days. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** Minutes and seconds until a deadline, for a running countdown: "14:05". "0:00" once passed. */
export function formatCountdown(deadline: DateInput, now: DateInput = Date.now()): string {
  const end = toDate(deadline);
  const start = toDate(now);
  if (!end || !start) return EM_DASH;
  const seconds = Math.max(0, Math.ceil((end.getTime() - start.getTime()) / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
