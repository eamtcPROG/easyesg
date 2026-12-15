import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PlatformStatusRecord } from '@easyesg/contracts';
import { characterCount, minutesOf, platformStatusFieldsOf, publicationRequestOf } from './platform-status-fields';

const record = (maintenance: PlatformStatusRecord['maintenance']): PlatformStatusRecord => ({
  state: 'degraded',
  messages: { ro: 'Exporturile întârzie.' },
  maintenance,
  revision: 4,
  changedByEmail: null,
  changedAt: null,
});

/**
 * The browser's zone is set far from Chișinău for this file, so a conversion that read the machine's clock — `new Date`
 * over a typed day and time — fails here on every machine, the developer's in Chișinău included.
 */
const zone = process.env.TZ;
beforeAll(() => {
  process.env.TZ = 'Pacific/Auckland';
});
afterAll(() => {
  process.env.TZ = zone;
});

describe('A-24’s fields', () => {
  it('shows a window as Chișinău’s wall clock, whatever the browser’s zone', () => {
    const fields = platformStatusFieldsOf(
      record({ startsAt: Date.UTC(2026, 7, 22, 23, 0), endsAt: Date.UTC(2026, 7, 23, 1, 0) }),
    );
    expect(fields).toMatchObject({
      state: 'degraded',
      ro: 'Exporturile întârzie.',
      en: '',
      announce: true,
      startDay: '2026-08-23',
      startTime: '02:00',
      endDay: '2026-08-23',
      endTime: '04:00',
    });
  });

  it('makes the publication back: trimmed messages, a blank one left out, the window as instants', () => {
    const fields = {
      ...platformStatusFieldsOf(record({ startsAt: Date.UTC(2026, 7, 22, 23, 0), endsAt: Date.UTC(2026, 7, 23, 1, 0) })),
      state: 'outage' as const,
      ro: '  Platforma este oprită. ',
      ru: '   ',
    };
    expect(publicationRequestOf({ fields, revision: 4 })).toEqual({
      state: 'outage',
      messages: { ro: 'Platforma este oprită.' },
      maintenance: { startsAt: Date.UTC(2026, 7, 22, 23, 0), endsAt: Date.UTC(2026, 7, 23, 1, 0) },
      revision: 4,
    });
    expect(publicationRequestOf({ fields: { ...fields, announce: false }, revision: 4 }).maintenance).toBeNull();
  });

  it('reads a time only as 24-hour HH:MM', () => {
    expect(minutesOf('02:30')).toBe(150);
    expect(minutesOf('24:00')).toBeNull();
    expect(minutesOf('2:30')).toBeNull();
  });

  it('counts characters as a reader does', () => {
    expect(characterCount(' ș😀 ')).toBe(2);
  });
});
