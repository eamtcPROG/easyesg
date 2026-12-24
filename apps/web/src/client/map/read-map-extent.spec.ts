import { describe, expect, it, vi } from 'vitest';
import { readMapExtent } from './read-map-extent';

const answering = (status: number, body: unknown) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

const EXTENT = { west: 26.6, south: 45.4, east: 30.2, north: 48.5, minZoom: 0, maxZoom: 15 };

/** What the map covers (task 292), or that there is none to draw. */
describe('readMapExtent', () => {
  it('answers the box and the zooms the map file holds', async () => {
    const send = answering(200, { object: EXTENT, messages: [] });
    await expect(readMapExtent({ fetch: send })).resolves.toEqual(EXTENT);
    expect(send).toHaveBeenCalledWith('/api/v1/map', expect.objectContaining({ credentials: 'same-origin' }));
  });

  it.each([
    ['no map is served', answering(503, { type: 'map-unavailable' })],
    ['the body is not the envelope', answering(200, EXTENT)],
    ['nothing answered', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))],
  ])('answers null where %s', async (_case, send) => {
    await expect(readMapExtent({ fetch: send })).resolves.toBeNull();
  });
});
