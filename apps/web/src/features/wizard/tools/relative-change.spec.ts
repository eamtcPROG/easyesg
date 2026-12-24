import { describe, expect, it } from 'vitest';
import { changeWords, relativeChange } from './relative-change';

describe('relativeChange', () => {
  it('is the later figure against the earlier one, as a fraction', () => {
    expect(Number(relativeChange({ base: '80', later: '40' }))).toBeCloseTo(-0.5);
    expect(Number(relativeChange({ base: '34.92', later: '73.52' }))).toBeCloseTo(1.1054, 3);
  });

  it('is nothing where either is not stated, or the earlier is zero', () => {
    expect(relativeChange({ base: null, later: '40' })).toBeNull();
    expect(relativeChange({ base: '80', later: '' })).toBeNull();
    expect(relativeChange({ base: '0', later: '40' })).toBeNull();
  });

  it('is zero for a difference only floating point can see', () => {
    expect(relativeChange({ base: '0.3', later: '0.30000000000000004' })).toBe('0');
  });
});

describe('changeWords', () => {
  it('splits a change into its direction and its size', () => {
    expect(changeWords('1.1054')).toEqual({ trend: 'up', size: '1.1054', places: 0 });
    expect(changeWords('-0.5')).toEqual({ trend: 'down', size: '0.5', places: 0 });
    expect(changeWords('0')).toEqual({ trend: 'level', size: '0', places: 0 });
  });

  it('keeps two decimals under one percent, so a small change is never said to be none', () => {
    expect(changeWords('-0.004')).toEqual({ trend: 'down', size: '0.004', places: 2 });
  });
});
