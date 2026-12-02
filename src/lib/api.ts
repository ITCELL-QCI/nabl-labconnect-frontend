/**
 * Typed fetch wrapper for the Lab Connect API.
 *
 * - Base URL comes from NEXT_PUBLIC_API_URL (http://localhost:3101/v1 locally).
 * - Requests carry the session cookie (`credentials: 'include'`).
 * - A failed request throws ApiError, which carries the contract's error body
 *   `{ code, message, details? }` plus the HTTP status.
 */

import type { ApiError as ContractErrorBody, ErrorCode, ValidationDetails } from '@/contract';

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3101/v1').replace(/\/+$/, '');

/** Codes produced by this client when no usable error body came back. */
export const CLIENT_ERROR_CODES = {
  network: 'NETWORK_ERROR',
  badResponse: 'BAD_RESPONSE',
} as const;
export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[keyof typeof CLIENT_ERROR_CODES];

/**
 * An API error code from the contract, or one of this client's own two.
 * A code newer than the synced contract still arrives as a plain string; compare codes, don't switch exhaustively.
 */
export type ApiErrorCode = ErrorCode | ClientErrorCode;

/** The error body every API endpoint returns: the contract's `{ code, message, details? }`. */
export interface ApiErrorBody extends Omit<ContractErrorBody, 'code'> {
  code: ApiErrorCode;
}

export class ApiError extends Error implements ApiErrorBody {
  readonly name = 'ApiError';
  /** HTTP status, or 0 when the request never reached the server. */
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: unknown;

  constructor(status: number, body: ApiErrorBody, options?: { cause?: unknown }) {
    super(body.message, options);
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/** Field messages from a VALIDATION_FAILED error, keyed by dot-joined path (`site.pincode`). Empty for other errors. */
export function validationIssues(error: unknown): Record<string, string> {
  if (!isApiError(error) || error.code !== 'VALIDATION_FAILED') return {};
  const details = error.details as Partial<ValidationDetails> | undefined;
  const out: Record<string, string> = {};
  for (const issue of Array.isArray(details?.issues) ? details.issues : []) {
    if (typeof issue?.path === 'string' && typeof issue?.message === 'string' && !(issue.path in out)) {
      out[issue.path] = issue.message;
    }
  }
  return out;
}

type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

export interface RequestOptions {
  /** Query string values. Arrays are sent comma-separated; null and undefined are skipped. */
  query?: Record<string, QueryValue>;
  /** JSON body (plain value) or a FormData for multipart uploads. */
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const url = API_URL + (path.startsWith('/') ? path : `/${path}`);
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length) params.set(key, value.join(','));
    } else {
      params.set(key, String(value));
    }
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

/** Shape check only: the code is not matched against the synced list, so a newer API still gets its message shown. */
function isErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const body = value as Record<string, unknown>;
  return typeof body.code === 'string' && typeof body.message === 'string';
}

async function request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  let body: BodyInit | undefined;
  if (options.body instanceof FormData) {
    // The browser sets the multipart Content-Type together with its boundary.
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body,
      credentials: 'include',
      signal: options.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError(
      0,
      { code: CLIENT_ERROR_CODES.network, message: 'Could not reach the server. Check your connection and try again.' },
      { cause },
    );
  }

  const text = response.status === 204 ? '' : await response.text();
  let payload: unknown;
  let parsed = true;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      parsed = false;
    }
  }

  if (!response.ok) {
    if (parsed && isErrorBody(payload)) {
      throw new ApiError(response.status, { code: payload.code, message: payload.message, details: payload.details });
    }
    throw new ApiError(response.status, {
      code: CLIENT_ERROR_CODES.badResponse,
      message: `The server answered with an error (${response.status}).`,
    });
  }
  if (!parsed) {
    throw new ApiError(response.status, {
      code: CLIENT_ERROR_CODES.badResponse,
      message: 'The server sent a response that could not be read.',
    });
  }
  return payload as T;
}

type BodylessOptions = Omit<RequestOptions, 'body'>;

export const api = {
  get: <T>(path: string, options?: BodylessOptions) => request<T>('GET', path, options),
  post: <T>(path: string, body?: unknown, options?: BodylessOptions) => request<T>('POST', path, { ...options, body }),
  put: <T>(path: string, body?: unknown, options?: BodylessOptions) => request<T>('PUT', path, { ...options, body }),
  patch: <T>(path: string, body?: unknown, options?: BodylessOptions) =>
    request<T>('PATCH', path, { ...options, body }),
  delete: <T>(path: string, options?: BodylessOptions) => request<T>('DELETE', path, options),
  /** Multipart upload. Build the FormData with the file and any text fields. */
  upload: <T>(path: string, form: FormData, options?: BodylessOptions) =>
    request<T>('POST', path, { ...options, body: form }),
};
