/**
 * The typed client for the Lab Connect API, built on the contract's route map.
 *
 * - `callApi('labTestsUpdate', { params, body })` takes a route key from `ROUTES` plus that route's
 *   typed params, query and body, and resolves to its typed response.
 * - Base URL comes from NEXT_PUBLIC_API_URL (http://localhost:3101/v1 locally).
 * - In the browser the session cookie travels with `credentials: 'include'`. On the server use
 *   `serverApi` from `lib/api-server.ts`, which forwards the incoming request's cookies.
 * - A multipart route (`POST /files`) takes the binary as `file`; the body's fields become text parts.
 * - A failed request throws ApiError, which carries the contract's error body
 *   `{ code, message, details? }` plus the HTTP status.
 */

import {
  FILE_UPLOAD_FIELD,
  ROUTES,
  buildPath,
  type ApiError as ContractErrorBody,
  type ErrorCode,
  type RouteBodyInput,
  type RouteDef,
  type RouteKey,
  type RouteParams,
  type RouteQueryInput,
  type RouteResponse,
  type ValidationDetails,
} from '@/contract';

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

type RouteOf<K extends RouteKey> = (typeof ROUTES)[K];
type Part<K extends RouteKey, P extends string, Shape> = RouteOf<K> extends Record<P, unknown> ? Shape : unknown;

/**
 * What a call to route `K` needs: `params` when the path has placeholders, `body` when the route takes
 * one, `file` when it is multipart, and an optional `query` when the route accepts one.
 */
export type CallInput<K extends RouteKey> = Part<K, 'params', { params: RouteParams<K> }> &
  Part<K, 'query', { query?: RouteQueryInput<K> }> &
  Part<K, 'body', { body: RouteBodyInput<K> }> &
  Part<K, 'multipart', { file: Blob; fileName?: string }>;

export interface CallOptions {
  signal?: AbortSignal;
  /** Server only: the `Cookie` header of the incoming request, forwarded to the API. */
  cookie?: string;
  /** Lets the request finish after the page is closed (small bodies only, as `fetch` allows). */
  keepalive?: boolean;
}

/** The input may be left out when the route needs neither params, body nor file. */
type CallArgs<K extends RouteKey> = object extends CallInput<K>
  ? [input?: CallInput<K>, options?: CallOptions]
  : [input: CallInput<K>, options?: CallOptions];

interface LooseInput {
  params?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  file?: Blob;
  fileName?: string;
}

/** Full URL of a route: prefix, filled path and query string. Arrays are comma-separated; empty values are skipped. */
export function buildUrl(path: string, params?: LooseInput['params'], query?: LooseInput['query']): string {
  const url = API_URL + buildPath(path, params);
  if (!query) return url;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length) search.set(key, value.join(','));
    } else {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `${url}?${qs}` : url;
}

/** Shape check only: the code is not matched against the synced list, so a newer API still gets its message shown. */
function isErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== 'object' || value === null) return false;
  const body = value as Record<string, unknown>;
  return typeof body.code === 'string' && typeof body.message === 'string';
}

/** The multipart form of an upload route: the binary under the contract's field name, then the text parts. */
function buildForm(input: LooseInput): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries((input.body ?? {}) as Record<string, unknown>)) {
    if (value !== undefined && value !== null) form.set(key, String(value));
  }
  const file = input.file as Blob;
  const name = input.fileName ?? (file instanceof File ? file.name : undefined);
  if (name === undefined) form.set(FILE_UPLOAD_FIELD, file);
  else form.set(FILE_UPLOAD_FIELD, file, name);
  return form;
}

async function send(route: RouteDef, input: LooseInput, options: CallOptions): Promise<unknown> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options.cookie) headers.Cookie = options.cookie;
  let body: BodyInit | undefined;
  if (route.multipart) {
    // The runtime sets the multipart Content-Type together with its boundary.
    body = buildForm(input);
  } else if (input.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(input.body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(route.path, input.params, input.query), {
      method: route.method,
      headers,
      body,
      credentials: 'include',
      signal: options.signal,
      keepalive: options.keepalive,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError(
      0,
      { code: CLIENT_ERROR_CODES.network, message: 'We could not reach Lab Connect. Check your internet connection and try again.' },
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
      message: 'Lab Connect is not responding properly right now. Please try again in a few minutes.',
    });
  }
  if (!parsed) {
    throw new ApiError(response.status, {
      code: CLIENT_ERROR_CODES.badResponse,
      message: 'Lab Connect is not responding properly right now. Please try again in a few minutes.',
    });
  }

  if (process.env.NODE_ENV === 'development') {
    // Development aid: say so when the API's answer has drifted from the contract. The data is still returned.
    const check = route.response.safeParse(payload);
    if (!check.success) {
      console.warn(`[api] ${route.method} ${route.path}: response does not match the contract`, check.error.issues);
    }
  }
  return payload;
}

/**
 * Calls one endpoint of the contract.
 *
 *   const tests = await callApi('labTestsList', { query: { page: 1 } });
 *   await callApi('labTestsUpdate', { params: { id }, body: { pricePaise: 85000 } });
 *   const file = await callApi('fileUpload', { body: { kind: 'application_form' }, file });
 */
export function callApi<K extends RouteKey>(key: K, ...args: CallArgs<K>): Promise<RouteResponse<K>> {
  const [input, options] = args;
  return send(ROUTES[key], (input ?? {}) as LooseInput, options ?? {}) as Promise<RouteResponse<K>>;
}
