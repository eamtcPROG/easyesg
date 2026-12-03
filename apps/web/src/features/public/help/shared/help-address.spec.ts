import { describe, expect, it } from 'vitest';
import { addressValue } from './help-address';

describe('addressValue', () => {
  it('reads a parameter given once', () => {
    expect(addressValue('b3')).toBe('b3');
    expect(addressValue('')).toBe('');
  });

  it('reads a parameter given twice, or not at all, as absent', () => {
    expect(addressValue(['b3', 'b4'])).toBeUndefined();
    expect(addressValue(undefined)).toBeUndefined();
  });
});
