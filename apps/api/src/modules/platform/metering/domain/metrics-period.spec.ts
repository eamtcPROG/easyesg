import { metricsPeriodOf } from './metrics-period';

describe('metricsPeriodOf (task 69; row (5))', () => {
  it('opens on the rolling 90 days ending today, both ends included', () => {
    expect(metricsPeriodOf({ from: undefined, to: undefined, today: '2026-11-30' })).toEqual({
      from: '2026-09-02',
      to: '2026-11-30',
    });
  });

  it('takes the two days asked for, a single day included', () => {
    expect(metricsPeriodOf({ from: '2026-04-01', to: '2026-05-31', today: '2026-11-30' })).toEqual({
      from: '2026-04-01',
      to: '2026-05-31',
    });
    expect(metricsPeriodOf({ from: '2026-04-01', to: '2026-04-01', today: '2026-11-30' })).toEqual({
      from: '2026-04-01',
      to: '2026-04-01',
    });
  });

  it.each([
    ['2026-04-01', undefined],
    [undefined, '2026-04-01'],
    ['2026-05-01', '2026-04-01'],
    ['2026-02-30', '2026-03-01'],
    ['1 April', '2026-05-01'],
  ])('refuses from %s to %s', (from, to) => {
    expect(metricsPeriodOf({ from, to, today: '2026-11-30' })).toBeNull();
  });
});
