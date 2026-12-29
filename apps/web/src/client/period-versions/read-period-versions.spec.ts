import { describe, expect, it, vi } from 'vitest';
import { readPeriodVersions } from './read-period-versions';

const answering = (status: number, body: unknown) =>
  vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(body), { status }));

const VERSIONS = { templateVersion: '1.3.0', taxonomyVersion: '2026-05-01' };

describe('readPeriodVersions', () => {
  it('asks about the day, on this origin, and answers what it would pin', async () => {
    const send = answering(200, { object: VERSIONS, messages: [] });
    await expect(readPeriodVersions({ startsOn: '2026-01-01', fetch: send })).resolves.toEqual(VERSIONS);
    expect(send).toHaveBeenCalledWith(
      '/api/v1/periods/versions?startsOn=2026-01-01',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });

  it.each([
    ['no version is registered for the day', answering(409, { type: 'conflict' })],
    ['the body is not the envelope', answering(200, VERSIONS)],
    ['nothing answered', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline'))],
  ])('answers null where %s', async (_case, send) => {
    await expect(readPeriodVersions({ startsOn: '2026-01-01', fetch: send })).resolves.toBeNull();
  });
});
