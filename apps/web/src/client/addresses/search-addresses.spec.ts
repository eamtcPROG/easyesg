import { describe, expect, it, vi } from 'vitest';
import { BALTI_BUILDING } from '@/test/site-fixture';
import { searchAddresses } from './search-addresses';

const answering = (status: number, body: unknown) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

const sent = (send: ReturnType<typeof answering>) => {
  const [address, init] = send.mock.calls[0] ?? [];
  return { address, init, body: JSON.parse(init?.body as string) as unknown };
};

/** The address search from the browser (task 292): what a reader typed, in a body and never in an address. */
describe('searchAddresses', () => {
  it('posts the words through the pass-through, and answers the matches in the order they came', async () => {
    const send = answering(200, { objects: [BALTI_BUILDING], total: 1, totalpages: 1, messages: [] });

    await expect(searchAddresses({ query: 'Strada Independenței 12', near: null, fetch: send })).resolves.toEqual([
      BALTI_BUILDING,
    ]);
    const { address, init, body } = sent(send);
    expect(address).toBe('/api/v1/addresses/search');
    expect(init).toMatchObject({ method: 'POST', credentials: 'same-origin', cache: 'no-store' });
    expect(body).toEqual({ query: 'Strada Independenței 12' });
  });

  it('says where the company already is, so a street without its town is looked for there first', async () => {
    const send = answering(200, { objects: [], total: 0, totalpages: 0, messages: [] });
    await searchAddresses({
      query: 'Ștefan cel Mare 1',
      near: { latitude: '47.7631', longitude: '27.9293' },
      fetch: send,
    });
    expect(sent(send).body).toEqual({
      query: 'Ștefan cel Mare 1',
      near: { latitude: '47.7631', longitude: '27.9293' },
    });
  });

  it.each([
    ['the search is not running', answering(503, { type: 'address-search-unavailable' })],
    ['the body is not the list envelope', answering(200, { items: [BALTI_BUILDING] })],
    ['nothing answered', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))],
  ])('answers null where %s', async (_case, send) => {
    await expect(searchAddresses({ query: 'Bălți', near: null, fetch: send })).resolves.toBeNull();
  });
});
