import { afterEach, describe, expect, it, vi } from 'vitest';
import { keptForAccount } from './kept-for-account';

/** What a tab keeps for the account signed in on it (task 276.4) — one while it is the same account, in a browser alone. */
describe('keptForAccount', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('answers the same one while the account is the same', () => {
    const create = vi.fn((input: { readonly accountId: string | null }) => ({ madeFor: input.accountId }));
    const kept = keptForAccount(create);

    const first = kept({ accountId: 'ana' });

    expect(kept({ accountId: 'ana' })).toBe(first);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('starts from nothing for another account, and for the first again after it', () => {
    const kept = keptForAccount(() => ({}));
    const ana = kept({ accountId: 'ana' });

    const ion = kept({ accountId: 'ion' });

    expect(ion).not.toBe(ana);
    expect(kept({ accountId: 'ana' })).not.toBe(ana);
  });

  it('keeps nothing on the server, where the next render may be another reader’s', () => {
    vi.stubGlobal('window', undefined);
    const kept = keptForAccount(() => ({}));

    expect(kept({ accountId: 'ana' })).not.toBe(kept({ accountId: 'ana' }));
  });
});
