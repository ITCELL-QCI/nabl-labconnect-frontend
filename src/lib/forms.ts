/**
 * Glue between React Hook Form and the contract's Zod schemas.
 *
 * A form keeps what its inputs hold (strings, booleans). A pure `toBody` function turns those values
 * into the request body, and `contractResolver` validates that body with the contract schema, so the
 * browser applies exactly the API's rules. Field names in the form match the paths of the body, which
 * is how a message finds its input.
 */
import { zodResolver } from '@hookform/resolvers/zod';
import type { FieldValues, Path, Resolver, UseFormSetError } from 'react-hook-form';
import type { z } from 'zod';
import { isApiError, validationIssues } from './api';

interface IssueLike {
  code?: string;
  input?: unknown;
  origin?: string;
  minimum?: number | bigint;
  maximum?: number | bigint;
  format?: string;
  expected?: string;
}

/**
 * Plain-language messages for the issues a person causes most often. Returns undefined for the rest,
 * so messages written into the contract ("Expected a 6-digit PIN code") and Zod's defaults still apply.
 */
export function friendlyIssue(issue: IssueLike): string | undefined {
  const empty = issue.input === undefined || issue.input === null || issue.input === '';
  if (issue.code === 'invalid_type') {
    if (empty) return 'Required';
    if (issue.expected === 'number' || issue.expected === 'int') return 'Enter a number';
  }
  if (issue.code === 'too_small') {
    if (issue.origin === 'string') {
      return Number(issue.minimum) <= 1 ? 'Required' : `Use at least ${issue.minimum} characters`;
    }
    if (issue.origin === 'number' || issue.origin === 'int') return `Must be ${issue.minimum} or more`;
  }
  if (issue.code === 'too_big') {
    if (issue.origin === 'string') return `Use at most ${issue.maximum} characters`;
    if (issue.origin === 'number' || issue.origin === 'int') return `Must be ${issue.maximum} or less`;
  }
  if (issue.code === 'invalid_format') {
    if (empty) return 'Required';
    if (issue.format === 'email') return 'Enter a valid email address';
    if (issue.format === 'date') return 'Enter a date';
  }
  return undefined;
}

/**
 * A resolver that validates `toBody(values)` with a contract schema. On success the form's submit
 * handler receives the parsed body, ready to send.
 */
export function contractResolver<V extends FieldValues, S extends z.ZodType>(
  schema: S,
  toBody: (values: V) => unknown,
): Resolver<V, unknown, z.output<S>> {
  const inner = zodResolver(schema as never, { error: friendlyIssue as never }) as unknown as Resolver<
    FieldValues,
    unknown,
    z.output<S>
  >;
  return ((values: V, context: unknown, options: never) =>
    inner(toBody(values) as FieldValues, context, options)) as unknown as Resolver<V, unknown, z.output<S>>;
}

/**
 * Validates a body with a contract schema outside a plain field-to-field mapping (lists whose rows
 * move, a single input that edits a list). Returns the parsed body, or each issue with its dot-joined path.
 */
export function checkBody<S extends z.ZodType>(
  schema: S,
  body: unknown,
): { ok: true; body: z.output<S> } | { ok: false; issues: { path: string; message: string }[] } {
  const result = schema.safeParse(body, { error: friendlyIssue as never });
  if (result.success) return { ok: true, body: result.data };
  return { ok: false, issues: result.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) };
}

/**
 * Shows an API failure in a form: field messages of a VALIDATION_FAILED answer go to the matching
 * inputs. Returns the message to show for the form as a whole, or null when every issue found its field.
 */
export function applyApiError<V extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<V>,
  fields: readonly Path<V>[],
): string | null {
  const issues = validationIssues(error);
  const unplaced: string[] = [];
  let placed = 0;
  for (const [path, message] of Object.entries(issues)) {
    if ((fields as readonly string[]).includes(path)) {
      setError(path as Path<V>, { type: 'server', message });
      placed += 1;
    } else {
      unplaced.push(path ? `${path}: ${message}` : message);
    }
  }
  if (placed && !unplaced.length) return null;
  if (unplaced.length) return unplaced.join('. ');
  return errorMessage(error);
}

/**
 * Like `applyApiError`, and also puts a business error that is about one input (for example
 * `BOOKING_CODE_MISMATCH` on the code the person typed) under that input with the API's message.
 * Returns the message for the form as a whole, or null when the error found its input.
 */
export function applyApiErrorWithCodes<V extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<V>,
  fields: readonly Path<V>[],
  fieldOfCode: Readonly<Partial<Record<string, Path<V>>>>,
): string | null {
  if (isApiError(error)) {
    const field = fieldOfCode[error.code];
    if (field) {
      setError(field, { type: 'server', message: error.message });
      return null;
    }
  }
  return applyApiError(error, setError, fields);
}

/** The text to show for any thrown value: the API's own message when there is one. */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) return error.message;
  return 'Something went wrong on our side. Please try again in a few minutes.';
}

/* ---------- text an input holds -> the value a body wants ---------- */

/** Trimmed text, or null when the input was left empty. */
export function textOrNull(value: string | null | undefined): string | null {
  const text = (value ?? '').trim();
  return text === '' ? null : text;
}

/**
 * A number typed into an input, or undefined when it was left empty.
 * Anything that is not a number becomes NaN, which the schema then refuses.
 */
export function numberOrUndefined(value: string | number | null | undefined): number | undefined {
  if (typeof value === 'number') return value;
  const text = (value ?? '').trim();
  if (text === '') return undefined;
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : Number.NaN;
}

/**
 * Rupees typed into an input ("850", "1,250.50") as integer paise; null when left empty.
 * More than two decimals, or anything that is not an amount, becomes NaN, which the schema then refuses.
 */
export function rupeesToPaise(value: string | null | undefined): number | null {
  const text = (value ?? '').replace(/[,\s₹]/g, '');
  if (text === '') return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return Number.NaN;
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
}

/** Integer paise as the text of a rupee input: 85000 -> "850", 85050 -> "850.50", null -> "". */
export function paiseToRupees(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return '';
  const rest = paise % 100;
  return rest === 0 ? String(paise / 100) : `${Math.trunc(paise / 100)}.${String(rest).padStart(2, '0')}`;
}
