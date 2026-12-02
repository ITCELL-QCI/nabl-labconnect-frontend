import { afterEach, describe, expect, it, vi } from 'vitest';
import { API_URL, ApiError, api, isApiError } from './api';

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

afterEach(() => vi.unstubAllGlobals());

describe('api', () => {
  it('sends credentials and builds the query string', async () => {
    const fetchMock = mockFetch(json(200, { items: [] }));
    await api.get('/bookings', { query: { status: ['PAID', 'SHIPPED'], page: 2, q: undefined } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API_URL}/bookings?status=PAID%2CSHIPPED&page=2`);
    expect(init?.credentials).toBe('include');
    expect(init?.method).toBe('GET');
  });

  it('sends JSON bodies with a content type', async () => {
    const fetchMock = mockFetch(json(200, { ok: true }));
    await api.post('/auth/login', { email: 'a@b.in' });
    const init = fetchMock.mock.calls[0][1];
    expect(init?.body).toBe('{"email":"a@b.in"}');
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe('application/json');
  });

  it('leaves the content type to the browser for multipart uploads', async () => {
    const fetchMock = mockFetch(json(200, { id: 'f1' }));
    const form = new FormData();
    form.set('file', new Blob(['x'], { type: 'application/pdf' }), 'report.pdf');
    await api.upload('/files', form);
    const init = fetchMock.mock.calls[0][1];
    expect(init?.body).toBe(form);
    expect((init?.headers as Record<string, string>)['Content-Type']).toBeUndefined();
  });

  it('returns undefined for 204', async () => {
    mockFetch(new Response(null, { status: 204 }));
    await expect(api.delete('/sessions/current')).resolves.toBeUndefined();
  });

  it('throws ApiError carrying the contract error body', async () => {
    mockFetch(json(409, { code: 'DEADLINE_PASSED', message: 'The payment window has closed.', details: { payBy: 'x' } }));
    const error = await api.post('/bookings/1/pay').catch((e: unknown) => e);
    expect(isApiError(error)).toBe(true);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.code).toBe('DEADLINE_PASSED');
    expect(apiError.message).toBe('The payment window has closed.');
    expect(apiError.details).toEqual({ payBy: 'x' });
  });

  it('throws BAD_RESPONSE when the error body is not the contract shape', async () => {
    mockFetch(new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = (await api.get('/labs').catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('BAD_RESPONSE');
    expect(error.status).toBe(502);
  });

  it('throws NETWORK_ERROR with status 0 when fetch fails', async () => {
    mockFetch(new TypeError('fetch failed'));
    const error = (await api.get('/labs').catch((e: unknown) => e)) as ApiError;
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.status).toBe(0);
  });
});
