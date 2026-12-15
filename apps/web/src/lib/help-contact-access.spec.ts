import { describe, expect, it } from 'vitest';
import { CONTACT_ACCESS_QUERY, contactStartsGranting } from './help-contact-access';

describe('S-34 opened to grant support access (task 238)', () => {
  it('starts the switch on for the value S-32 writes, and for nothing else', () => {
    expect(contactStartsGranting(CONTACT_ACCESS_QUERY.access)).toBe(true);
    expect(contactStartsGranting('1')).toBe(true);
    for (const other of [undefined, '', '0', 'true', ['1']]) expect(contactStartsGranting(other)).toBe(false);
  });
});
