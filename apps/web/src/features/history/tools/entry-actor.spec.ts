import { describe, expect, it } from 'vitest';
import { ACTOR_KIND, entryActorOf } from './entry-actor';

const READER = '0192f000-0000-7000-8000-00000000a001';
const OTHER = '0192f000-0000-7000-8000-00000000a002';

/** S-12's person line (task 84.2): the platform, an erased account, or a person — the reader and the removed marked. */
describe('entryActorOf', () => {
  it('reads no actor as the platform’s change', () => {
    expect(entryActorOf({ actor: null, readerAccountId: READER })).toEqual({ kind: ACTOR_KIND.PLATFORM });
  });

  it('keeps an erased account’s change, unnamed, and still marks it removed', () => {
    expect(
      entryActorOf({ actor: { accountId: OTHER, name: null, removed: true, through: [] }, readerAccountId: READER }),
    ).toEqual({ kind: ACTOR_KIND.ERASED, removed: true, through: [] });
  });

  it('marks the reader as themself, and a person without access as removed', () => {
    expect(
      entryActorOf({ actor: { accountId: READER, name: 'Ana Rusu', removed: false, through: [] }, readerAccountId: READER }),
    ).toEqual({ kind: ACTOR_KIND.PERSON, name: 'Ana Rusu', you: true, removed: false, through: [] });
    expect(
      entryActorOf({ actor: { accountId: OTHER, name: 'Dorin Mardari', removed: true, through: [] }, readerAccountId: READER }),
    ).toMatchObject({ you: false, removed: true });
  });

  it('carries the advisor firms a change came through, for the line to name (task 271)', () => {
    const actor = { accountId: OTHER, name: 'Ion Ciobanu', removed: false, through: ['Ciobanu Consultanță'] };
    expect(entryActorOf({ actor, readerAccountId: READER })).toMatchObject({ removed: false, through: ['Ciobanu Consultanță'] });
  });
});
