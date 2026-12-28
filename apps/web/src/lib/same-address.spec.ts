import { describe, expect, it } from 'vitest';
import { isSameAddress } from './same-address';

/** Two spellings of one mailbox are one account, as `account_email_key` has them (task 308 gathered three copies). */
describe('isSameAddress', () => {
  it('reads one address whatever its case, and two addresses as two', () => {
    expect(isSameAddress('Ana.Rusu@Example.md', 'ana.rusu@example.md')).toBe(true);
    expect(isSameAddress('ana.rusu@example.md', 'ana.popa@example.md')).toBe(false);
  });
});
