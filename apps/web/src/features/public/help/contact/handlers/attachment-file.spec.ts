import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));

import { forwardAttachmentFile } from './attachment-file';

/**
 * Support's link to a request's file (task 237): what reaches the api — the token on the api's own path, and nothing
 * that carries an identity — and what reaches support, the bytes with the headers that save them and keep them uncached.
 */
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('API_BASE_URL', 'http://api.test/api/v1');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe('a request’s file, from support’s link (task 237)', () => {
  it('asks the api for the token’s file, carrying only the language', async () => {
    fetchMock.mockResolvedValue(new Response('%PDF', { status: 200 }));
    await forwardAttachmentFile({ token: 'v1~abc~def', language: 'ro' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://api.test/api/v1/support/attachments/v1~abc~def');
    const sent = new Headers(init.headers);
    expect(sent.get('accept-language')).toBe('ro');
    expect([...sent.keys()]).toEqual(['accept-language']);
  });

  it('hands the bytes over with the headers that save them, and drops the rest', async () => {
    fetchMock.mockResolvedValue(
      new Response('%PDF-1.7', {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'content-disposition': 'attachment; filename="factura.pdf"',
          'cache-control': 'private, no-store',
          'x-content-type-options': 'nosniff',
          'set-cookie': 'tracker=1',
        },
      }),
    );
    const response = await forwardAttachmentFile({ token: 't', language: null });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('%PDF-1.7');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="factura.pdf"');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('passes a refusal as the api answered it, and answers 503 for an api it cannot reach', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{"status":404}', { status: 404, headers: { 'content-type': 'application/problem+json' } }));
    expect((await forwardAttachmentFile({ token: 't', language: null })).status).toBe(404);
    fetchMock.mockRejectedValueOnce(new TypeError('fetch failed'));
    expect((await forwardAttachmentFile({ token: 't', language: null })).status).toBe(503);
  });
});
