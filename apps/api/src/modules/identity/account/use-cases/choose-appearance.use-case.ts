import { AuthenticationRequiredError } from '@api/modules/identity/membership/errors/membership.errors';
import type { AccountProfileStore } from '../interfaces/account-profile-store.interface';
import type { Appearance } from '../models/account.model';

export interface ChooseAppearanceCommand {
  readonly accountId: string;
  readonly appearance: Appearance;
}

/**
 * The account menu's *Appearance* (task 288; FR-9; `design_spec.md` §4.2, OQ-14) — light, dark or the device's own, kept
 * on the account.
 *
 * **Its own write rather than a member of `SaveAccountProfile`'s.** S-27 saves the whole profile at once and does not
 * draw this, so one write would have it send back a value it read minutes ago and undo a choice made in the menu since.
 */
export class ChooseAppearance {
  constructor(private readonly store: AccountProfileStore) {}

  async execute(command: ChooseAppearanceCommand): Promise<Appearance> {
    const appearance = await this.store.chooseAppearance(command);
    // A session outliving its account, as `ReadAccountProfile` answers it.
    if (appearance === null) throw new AuthenticationRequiredError();
    return appearance;
  }
}
