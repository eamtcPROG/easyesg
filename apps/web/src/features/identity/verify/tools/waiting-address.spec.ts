import { describe, expect, it } from 'vitest';
import { readWaitingAddress } from './waiting-address';

/** The address S-02's waiting page asks about, checked before the handler acts on it (task 308). */
describe('readWaitingAddress', () => {
  it('reads the address the page is waiting for, and anything else as none', () => {
    expect(readWaitingAddress({ email: 'ana@example.md' })).toBe('ana@example.md');
    expect(readWaitingAddress({ email: '' })).toBeNull();
    expect(readWaitingAddress({ email: 7 })).toBeNull();
    expect(readWaitingAddress(null)).toBeNull();
  });
});
