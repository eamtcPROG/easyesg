import { metricThresholdsRefusal, readMetricThresholds } from './metric-thresholds';

describe('the adoption metric thresholds (task 69; 182/55)', () => {
  it('reads each metric’s threshold, a metric left out having none', () => {
    expect(readMetricThresholds({ thresholds: { module_funnel: 10, rule_firings: 5 } })).toEqual(
      new Map([
        ['module_funnel', 10],
        ['rule_firings', 5],
      ]),
    );
  });

  it.each([
    [null, 'not an object'],
    [{ thresholds: {}, more: 1 }, 'holds anything but "thresholds"'],
    [{ thresholds: [] }, '"thresholds" is not an object'],
    [{ thresholds: { reports: 10 } }, '"reports" is not a metric'],
    [{ thresholds: { module_funnel: 0 } }, '"module_funnel" is not a whole number of at least 1'],
    [{ thresholds: { module_funnel: 2.5 } }, '"module_funnel" is not a whole number of at least 1'],
  ])('refuses %j: %s', (payload, refusal) => {
    expect(metricThresholdsRefusal(payload)).toBe(refusal);
    expect(readMetricThresholds(payload)).toBeNull();
  });
});
