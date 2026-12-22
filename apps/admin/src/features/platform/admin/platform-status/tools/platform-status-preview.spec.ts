import { describe, expect, it } from 'vitest';
import type { PlatformStatusFields } from './platform-status-fields';
import { platformStatusPreviewOf } from './platform-status-preview';

const NOW = new Date(Date.UTC(2026, 7, 22, 12, 0));

const fields = (over: Partial<PlatformStatusFields> = {}): PlatformStatusFields => ({
  state: 'degraded',
  ro: '',
  en: '',
  ru: '',
  announce: false,
  startDay: '2026-08-23',
  startTime: '02:00',
  endDay: '2026-08-23',
  endTime: '04:00',
  ...over,
});

const windowOf = (over: Partial<PlatformStatusFields>) =>
  platformStatusPreviewOf({ fields: fields({ announce: true, ...over }), now: NOW }).maintenance;

describe('platformStatusPreviewOf (A-24, task 294)', () => {
  it('says the state and the Romanian message as typed, and nothing of a blank one', () => {
    expect(platformStatusPreviewOf({ fields: fields({ ro: '  Exporturile întârzie. ' }), now: NOW })).toEqual({
      state: 'degraded',
      message: 'Exporturile întârzie.',
      maintenance: null,
    });
    // A translation alone is refused by the form, and is not what a Romanian reader would see.
    expect(platformStatusPreviewOf({ fields: fields({ ro: '  ', en: 'Exports are slow.' }), now: NOW }).message).toBeNull();
  });

  it('says a window in Chișinău’s hours, planned until it starts and under way after', () => {
    expect(windowOf({})).toEqual({
      phase: 'planned',
      startsAt: new Date(Date.UTC(2026, 7, 22, 23, 0)),
      endsAt: new Date(Date.UTC(2026, 7, 23, 1, 0)),
    });
    expect(windowOf({ startDay: '2026-08-22', startTime: '10:00' })?.phase).toBe('ongoing');
  });

  it('leaves a window out until its four parts make one readers would be shown', () => {
    expect(platformStatusPreviewOf({ fields: fields(), now: NOW }).maintenance).toBeNull();
    expect(windowOf({ startDay: '' })).toBeNull();
    expect(windowOf({ endTime: '4' })).toBeNull();
    expect(windowOf({ endTime: '02:00' })).toBeNull();
    expect(windowOf({ startDay: '2026-08-20', endDay: '2026-08-21' })).toBeNull();
  });
});
