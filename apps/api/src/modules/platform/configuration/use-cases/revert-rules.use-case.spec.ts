import { RulesNothingToRevertError } from '../errors/rules-console.errors';
import type { RulesConsoleStore } from '../interfaces/rules-console-store.interface';
import { RULE_FAMILY, type RuleVersion } from '../models/rules-console.model';
import { RevertRules } from './revert-rules.use-case';

/**
 * What a revert answers its caller (task 295; NFR-85). The two refusals are both a conflict on the wire, so what tells
 * them apart is what each says next: a colleague's change is read again, a window's first revision is corrected instead.
 */
const COMMAND = { family: RULE_FAMILY.FACTOR_SET, scope: 'md', revision: 4 };
const storeReverting = (answer: RuleVersion | null): RulesConsoleStore => ({
  sets: () => Promise.reject(new Error('not read')),
  saveDraft: () => Promise.reject(new Error('not saved')),
  discardDraft: () => Promise.reject(new Error('not discarded')),
  publish: () => Promise.reject(new Error('not published')),
  revert: () => Promise.resolve(answer),
});

describe('going back a revision', () => {
  it('answers the version put back', async () => {
    const back = { id: '01930000-0000-7000-8000-000000000295', revision: 3 };
    await expect(new RevertRules(storeReverting(back)).execute(COMMAND)).resolves.toEqual(back);
  });

  it('refuses a window’s first revision in words of its own', async () => {
    const refused = new RevertRules(storeReverting(null)).execute(COMMAND);
    await expect(refused).rejects.toBeInstanceOf(RulesNothingToRevertError);
    await expect(refused).rejects.toMatchObject({ messageKey: 'platform.rules.nothing_to_revert' });
  });
});
