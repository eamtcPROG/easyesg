import { describe, expect, it, vi } from 'vitest';
import { API_OUTCOME } from '@/lib/api-outcome';
import { sendSupportRequestWithFiles } from './send-support-request';

const REQUEST = { topic: 'reporting', question: 'Factura e atașată.', replyLocale: 'ro', module: 'B3' } as const;
const FILE = new File(['%PDF-1.7'], 'Factură.pdf', { type: 'application/pdf' });

const answering = (response: Response | Error) =>
  vi.fn<typeof fetch>(() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response)));

/** Task 237: S-34's request with files, sent from the browser as multipart through the pass-through. */
describe('a request sent with files (task 237)', () => {
  it('posts the fields and the files as multipart, in the interface’s language', async () => {
    const fetch = answering(Response.json({ object: { reference: 'SR-000042' }, messages: [] }, { status: 201 }));
    const outcome = await sendSupportRequestWithFiles({ request: REQUEST, files: [FILE], locale: 'ru', fetch });

    expect(outcome).toEqual({ status: API_OUTCOME.Ok, value: { reference: 'SR-000042' }, messages: [] });
    const [path, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(path).toBe('/api/v1/support/requests');
    expect(new Headers(init.headers).get('accept-language')).toBe('ru');
    expect(new Headers(init.headers).get('content-type')).toBeNull();
    const body = init.body as FormData;
    expect(body.get('topic')).toBe('reporting');
    expect(body.get('module')).toBe('B3');
    expect((body.getAll('attachments')[0] as File).name).toBe('Factură.pdf');
  });

  it('reads a refusal as the api’s own problem, and a network failure as unreachable', async () => {
    const refused = await sendSupportRequestWithFiles({
      request: REQUEST,
      files: [FILE],
      locale: 'ro',
      fetch: answering(
        Response.json({ type: 'https://easyesg.md/problems/payload-too-large', status: 413, detail: 'Prea mari.' }, { status: 413 }),
      ),
    });
    expect(refused).toMatchObject({ status: API_OUTCOME.Problem, problem: { status: 413, detail: 'Prea mari.' } });

    const unreachable = await sendSupportRequestWithFiles({
      request: REQUEST,
      files: [FILE],
      locale: 'ro',
      fetch: answering(new TypeError('Failed to fetch')),
    });
    expect(unreachable).toEqual({ status: API_OUTCOME.Unreachable });
  });
});
