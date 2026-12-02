import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));

import { forwardHelpDownload } from './download-file';

/**
 * A help download forwarded with no session (task 234): what reaches the api — the path and query as asked, and nothing
 * that carries an identity — and what reaches the browser, the file's bytes with the headers that save it.
 */
const fetchMock = vi.fn();
const PATH = '/api/v1/content/help/downloads/data-checklist/file?locale=ru';

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock);
  vi.stubEnv('API_BASE_URL', 'http://api.test/api/v1');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  fetchMock.mockReset();
});

describe('a help download’s file', () => {
  it('asks the api for the same path and query, carrying neither the cookie nor a bearer', async () => {
    fetchMock.mockResolvedValue(new Response('%PDF', { status: 200 }));
    await forwardHelpDownload(
      new NextRequest(`http://web.test${PATH}`, {
        headers: { cookie: 'easyesg_session=sealed', authorization: 'Bearer x', 'accept-language': 'ru' },
      }),
    );
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`http://api.test${PATH}`);
    const sent = new Headers(init.headers);
    expect(sent.get('cookie')).toBeNull();
    expect(sent.get('authorization')).toBeNull();
    expect(sent.get('accept-language')).toBe('ru');
  });

  it('hands the bytes over with the headers that save them, and drops the rest', async () => {
    fetchMock.mockResolvedValue(
      new Response('%PDF-1.7', {
        status: 200,
        headers: {
          'content-type': 'application/pdf',
          'content-disposition': 'attachment; filename="checklist.pdf"',
          'cache-control': 'public, max-age=300',
          etag: '"abc"',
          'set-cookie': 'tracker=1',
        },
      }),
    );
    const response = await forwardHelpDownload(new NextRequest(`http://web.test${PATH}`));
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('%PDF-1.7');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="checklist.pdf"');
    expect(response.headers.get('etag')).toBe('"abc"');
    expect(response.headers.get('cache-control')).toBe('public, max-age=300');
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('passes a refusal through as the api answered it', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"status":404}', { status: 404, headers: { 'content-type': 'application/problem+json' } }),
    );
    const response = await forwardHelpDownload(new NextRequest(`http://web.test${PATH}`));
    expect(response.status).toBe(404);
    expect(response.headers.get('content-type')).toBe('application/problem+json');
  });

  it('answers 503 where the api cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    const response = await forwardHelpDownload(new NextRequest(`http://web.test${PATH}`));
    expect(response.status).toBe(503);
  });
});
