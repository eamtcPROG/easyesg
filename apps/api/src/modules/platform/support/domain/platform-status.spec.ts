import {
  maintenanceShown,
  messageFor,
  PLATFORM_STATE,
  PLATFORM_STATUS_FAULT,
  platformStatusesAreEqual,
  platformStatusFault,
  platformStatusPayload,
  platformStatusRefusal,
  readPlatformStatus,
  trimmedMessages,
} from './platform-status';

const window = { startsAt: new Date('2026-08-22T23:00:00Z'), endsAt: new Date('2026-08-23T01:00:00Z') };

describe('platform status', () => {
  it('reads the seed: operational, no message, no window', () => {
    expect(readPlatformStatus({ state: 'operational', message: null, maintenance: null })).toEqual({
      state: PLATFORM_STATE.OPERATIONAL,
      messages: {},
      maintenance: null,
    });
  });

  it('reads a message per language and a window of epoch milliseconds', () => {
    const status = readPlatformStatus({
      state: 'degraded',
      message: { ro: '  Exporturile întârzie. ', en: 'Exports are slow.' },
      maintenance: { startsAt: window.startsAt.getTime(), endsAt: window.endsAt.getTime() },
    });
    expect(status).toEqual({
      state: PLATFORM_STATE.DEGRADED,
      messages: { ro: 'Exporturile întârzie.', en: 'Exports are slow.' },
      maintenance: window,
    });
  });

  it.each([
    ['an unknown state', { state: 'maintenance' }],
    ['a message in a language the platform does not publish in', { state: 'outage', message: { ro: 'a', de: 'b' } }],
    ['a message that is not text', { state: 'outage', message: { ro: 3 } }],
    ['an English message with no Romanian one', { state: 'outage', message: { en: 'Down.' } }],
    ['a message past 500 characters', { state: 'outage', message: { ro: 'x'.repeat(501) } }],
    ['a window ending as it starts', { state: 'operational', maintenance: { startsAt: 5, endsAt: 5 } }],
    ['a window of strings', { state: 'operational', maintenance: { startsAt: '2026-08-23', endsAt: '2026-08-24' } }],
  ])('reads nothing from %s, and the store refuses it', (_case, payload) => {
    expect(readPlatformStatus(payload)).toBeNull();
    expect(platformStatusRefusal(payload)).not.toBeNull();
  });

  it('admits 500 characters, counted as characters rather than code units', () => {
    expect(readPlatformStatus({ state: 'outage', message: { ro: 'ș'.repeat(500) } })).not.toBeNull();
    expect(readPlatformStatus({ state: 'outage', message: { ro: '😀'.repeat(500) } })).not.toBeNull();
  });

  it('names the first fault in the order A-24 lays its fields out', () => {
    expect(
      platformStatusFault({
        state: PLATFORM_STATE.OUTAGE,
        messages: { en: 'x'.repeat(600) },
        maintenance: { startsAt: window.endsAt, endsAt: window.startsAt },
      }),
    ).toBe(PLATFORM_STATUS_FAULT.MESSAGE_SOURCE_MISSING);
    expect(
      platformStatusFault({ state: PLATFORM_STATE.OUTAGE, messages: {}, maintenance: { startsAt: window.endsAt, endsAt: window.startsAt } }),
    ).toBe(PLATFORM_STATUS_FAULT.MAINTENANCE_ORDER);
  });

  it('drops a blank language when it trims', () => {
    expect(trimmedMessages({ ro: ' Lent. ', en: '   ', ru: '' })).toEqual({ ro: 'Lent.' });
  });

  it('stores what it reads back', () => {
    const status = { state: PLATFORM_STATE.DEGRADED, messages: { ro: 'Lent.' }, maintenance: window };
    expect(readPlatformStatus(platformStatusPayload(status))).toEqual(status);
    expect(platformStatusPayload({ ...status, messages: {}, maintenance: null })).toEqual({
      state: 'degraded',
      message: null,
      maintenance: null,
    });
  });

  it('calls two statuses equal only when they say the same thing', () => {
    const a = { state: PLATFORM_STATE.DEGRADED, messages: { ro: 'Lent.' }, maintenance: window };
    expect(platformStatusesAreEqual({ a, b: { ...a, messages: { ro: 'Lent.' } } })).toBe(true);
    expect(platformStatusesAreEqual({ a, b: { ...a, messages: { ro: 'Lent.', en: 'Slow.' } } })).toBe(false);
    expect(platformStatusesAreEqual({ a, b: { ...a, maintenance: null } })).toBe(false);
  });

  it('serves the language asked, Romanian where it was not written, and nothing where nothing was', () => {
    const messages = { ro: 'Lent.', en: 'Slow.' };
    expect(messageFor({ messages, locale: 'en' })).toEqual({ text: 'Slow.', locale: 'en' });
    expect(messageFor({ messages, locale: 'ru' })).toEqual({ text: 'Lent.', locale: 'ro' });
    expect(messageFor({ messages: {}, locale: 'ru' })).toBeNull();
  });

  it('shows a window until its end passes', () => {
    expect(maintenanceShown(window, new Date('2026-08-22T12:00:00Z'))).toBe(window);
    expect(maintenanceShown(window, new Date('2026-08-23T00:30:00Z'))).toBe(window);
    expect(maintenanceShown(window, window.endsAt)).toBeNull();
    expect(maintenanceShown(null, window.startsAt)).toBeNull();
  });
});
