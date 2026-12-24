import { AuthenticationRequiredError } from '@api/modules/identity/membership/errors/membership.errors';
import type { AccountProfileStore } from '../interfaces/account-profile-store.interface';
import { APPEARANCE, type Appearance } from '../models/account.model';
import { ChooseAppearance } from './choose-appearance.use-case';

/** One account, `ana`, whose appearance is the only thing written. */
const storeOf = (written: Appearance[]): AccountProfileStore => ({
  find: () => Promise.reject(new Error('the choice reads no profile')),
  save: () => Promise.reject(new Error('the choice saves no profile')),
  chooseAppearance: ({ accountId, appearance }) => {
    if (accountId !== 'ana') return Promise.resolve(null);
    written.push(appearance);
    return Promise.resolve(appearance);
  },
});

describe('ChooseAppearance', () => {
  it('keeps the choice on the account, and answers it', async () => {
    const written: Appearance[] = [];
    const chosen = await new ChooseAppearance(storeOf(written)).execute({
      accountId: 'ana',
      appearance: APPEARANCE.DARK,
    });

    expect(chosen).toBe('dark');
    expect(written).toEqual(['dark']);
  });

  it('answers a session whose account is gone as signed out, never as saved', async () => {
    await expect(
      new ChooseAppearance(storeOf([])).execute({ accountId: 'nobody', appearance: APPEARANCE.LIGHT }),
    ).rejects.toBeInstanceOf(AuthenticationRequiredError);
  });
});
