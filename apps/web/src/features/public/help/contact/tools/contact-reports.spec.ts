import { describe, expect, it } from 'vitest';
import { sectionsOf } from './contact-reports';

describe('sectionsOf (S-34; task 236)', () => {
  it('offers the Basic Module’s eleven for a Basic report, and the Comprehensive nine beside them', () => {
    expect(sectionsOf('basic')).toEqual(['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11']);
    expect(sectionsOf('basic_and_comprehensive')).toHaveLength(20);
    expect(sectionsOf('basic_and_comprehensive').slice(11)).toEqual(['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9']);
  });

  it('answers the same list for a scope each time, so an effect reading it does not run on every render', () => {
    expect(sectionsOf('basic')).toBe(sectionsOf('basic'));
    expect(sectionsOf('basic_and_comprehensive')).toBe(sectionsOf('basic_and_comprehensive'));
  });
});
