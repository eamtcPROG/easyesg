import { isLowConfidence } from './low-confidence';

describe('isLowConfidence (FR-83 behaviour 4; 182/55)', () => {
  it.each([
    [10, 9, true],
    [10, 10, false],
    [10, 11, false],
    [undefined, 1_000, true],
  ])('a threshold of %s with %s contributing is low-confidence: %s', (threshold, contributing, expected) => {
    expect(isLowConfidence({ threshold, contributing })).toBe(expected);
  });
});
