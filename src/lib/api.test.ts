import { afterEach, describe, expect, it, vi } from 'vitest';
import { FILE_UPLOAD_FIELD } from '@/contract';
import { API_URL, ApiError, buildUrl, callApi, isApiError, validationIssues } from './api';

function mockFetch(response: Response | Error) {
  const fn = vi.fn<typeof fetch>(async () => {
    if (response instanceof Error) throw response;
    return response;
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const ID = '0b8f5a0e-6f0f-4d5e-9d53-0d6f1f7f3a11';

afterEach(() => vi.unstubAllGlobals());

describe('buildUrl', () => {
  it('fills path placeholders and encodes them', () => {
    expect(buildUrl('/lab/tests/:id', { id: ID })).toBe(`${API_URL}/lab/tests/${ID}`);
    expect(buildUrl('/verify/:ulr', { ulr: 'TC/77 81' })).toBe(`${API_URL}/verify/TC%2F77%2081`);
  });

  it('refuses a path with a missing parameter', () => {
    expect(() => buildUrl('/lab/tests/:id', {})).toThrow(/Missing path parameter "id"/);
  });

  it('joins arrays with commas and skips empty query values', () => {
    expect(buildUrl('/bookings', undefined, { status: ['PAID', 'SHIPPED'], page: 2, q: undefined, x: '', y: null })).toBe(
      `${API_URL}/bookings?status=PAID%2CSHIPPED&page=2`,
    );
    expect(buildUrl('/bookings', undefined, { status: [] })).toBe(`${API_URL}/bookings`);
  });
});

describe('callApi', () => {
  it('uses the method and path of the route and sends credentials', async () => {
    const fetchMock = mockFetch(json(200, { items: [], total: 0, page: 1, pageSize: 20 }));
    await callApi('adminLabApplicationsList', { query: { status: 'pending', page: 2 } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/admin/lab-applications?status=pending&page=2`);
    expect(init?.method).toBe('GET');
    expect(init?.credentials).toBe('include');
    expect(init?.body).toBeUndefined();
  });

  it('needs no input for a route without params or body', async () => {
    const fetchMock = mockFetch(json(200, { ok: true }));
    await callApi('authLogout');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/auth/logout`);
    expect(init?.method).toBe('POST');
  });

  it('builds the path from params and sends the body as JSON', async () => {
    const fetchMock = mockFetch(json(200, {}));
    await callApi('labTestsUpdate', { params: { id: ID }, body: { pricePaise: 85000 } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/lab/tests/${ID}`);
    expect(init?.method).toBe('PATCH');
    expect(init?.body).toBe('{"pricePaise":85000}');
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('forwards a cookie header when one is given (server components)', async () => {
    const fetchMock = mockFetch(json(200, {}));
    await callApi('authMe', undefined, { cookie: 'lc_session=abc; lc_role=lab' });
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Cookie).toBe('lc_session=abc; lc_role=lab');
  });

  it('sends no cookie header from the browser', async () => {
    const fetchMock = mockFetch(json(200, {}));
    await callApi('authMe');
    const headers = fetchMock.mock.calls[0][1]?.headers as Record<string, string>;
    expect(headers.Cookie).toBeUndefined();
  });

  it('sends a multipart route as form data: the file part plus the text parts', async () => {
    const fetchMock = mockFetch(json(201, { id: ID }));
    const file = new File(['%PDF-1.4'], 'application.pdf', { type: 'application/pdf' });
    await callApi('fileUpload', { body: { kind: 'application_form' }, file });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/files`);
    expect(init?.method).toBe('POST');
    const form = init?.body as FormData;
    expect(form).toBeInstanceOf(FormData);
    expect(form.get('kind')).toBe('application_form');
    const part = form.get(FILE_UPLOAD_FIELD) as File;
    expect(part.name).toBe('application.pdf');
    expect(part.type).toBe('application/pdf');
    expect(await part.text()).toBe('%PDF-1.4');
    // The runtime adds the multipart content type with its boundary.
    expect((init?.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('names a blob upload with fileName', async () => {
    const fetchMock = mockFetch(json(201, { id: ID }));
    await callApi('fileUpload', {
      body: { kind: 'application_doc' },
      file: new Blob(['x'], { type: 'image/png' }),
      fileName: 'certificate.png',
    });
    const form = fetchMock.mock.calls[0][1]?.body as FormData;
    expect((form.get(FILE_UPLOAD_FIELD) as File).name).toBe('certificate.png');
  });

  it('returns the parsed response body', async () => {
    mockFetch(json(200, { ok: true }));
    await expect(callApi('authLogout')).resolves.toEqual({ ok: true });
  });
});

describe('error mapping', () => {
  it('throws ApiError carrying the contract error body and the status', async () => {
    mockFetch(json(409, { code: 'APPLICATION_ALREADY_REVIEWED', message: 'Already reviewed.', details: { by: 'x' } }));
    const error = await callApi('adminLabApplicationApprove', { params: { id: ID }, body: {} }).catch((e: unknown) => e);
    expect(isApiError(error)).toBe(true);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe('APPLICATION_ALREADY_REVIEWED');
    expect(apiError.message).toBe('Already reviewed.');
    expect(apiError.details).toEqual({ by: 'x' });
  });

  it('keeps an error code newer than the synced contract', async () => {
    mockFetch(json(409, { code: 'SOMETHING_NEW', message: 'A newer rule.' }));
    const error = (await callApi('authMe').catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('SOMETHING_NEW');
    expect(error.message).toBe('A newer rule.');
  });

  it('throws BAD_RESPONSE when the error body is not the contract shape', async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = (await callApi('authMe').catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('BAD_RESPONSE');
    expect(error.status).toBe(502);
  });

  it('throws BAD_RESPONSE when a successful answer is not JSON', async () => {
    mockFetch(new Response('<html>ok</html>', { status: 200 }));
    const error = (await callApi('authMe').catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('BAD_RESPONSE');
    expect(error.status).toBe(200);
  });

  it('throws NETWORK_ERROR with status 0 when fetch fails', async () => {
    mockFetch(new TypeError('fetch failed'));
    const error = (await callApi('authMe').catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.status).toBe(0);
  });

  it('lets an abort pass through untouched', async () => {
    mockFetch(new DOMException('Aborted', 'AbortError'));
    const error = await callApi('authMe').catch((e: unknown) => e);
    expect(isApiError(error)).toBe(false);
    expect((error as DOMException).name).toBe('AbortError');
  });

  it('reads field messages out of a VALIDATION_FAILED error', async () => {
    mockFetch(
      json(400, {
        code: 'VALIDATION_FAILED',
        message: 'Check the highlighted fields.',
        details: {
          issues: [
            { path: 'site.pincode', message: 'Expected a 6-digit PIN code' },
            { path: 'site.pincode', message: 'second message for the same field' },
            { path: 'gstin', message: 'Expected a 15-character GSTIN' },
          ],
        },
      }),
    );
    const error = await callApi('authMe').catch((e: unknown) => e);
    expect(validationIssues(error)).toEqual({
      'site.pincode': 'Expected a 6-digit PIN code',
      gstin: 'Expected a 15-character GSTIN',
    });
    expect(validationIssues(new Error('other'))).toEqual({});
  });
});
