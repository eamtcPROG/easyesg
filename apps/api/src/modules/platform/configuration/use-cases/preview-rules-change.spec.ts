import { RulesNothingToRevertError, RulesReachUnknownError, RulesWindowUndatedError } from '../errors/rules-console.errors';
import type { RulesChangeJudge } from '../interfaces/rules-change-judge.interface';
import { RULE_FAMILY } from '../models/rules-console.model';
import type { RuleLeaving } from '../models/rules-reach.model';
import { PreviewRulesPublication } from './preview-rules-publication.use-case';
import { PreviewRulesReversion } from './preview-rules-reversion.use-case';
import type { ReachOfRules } from './reach-of-rules';
import { ReadRulesReach } from './read-rules-reach.use-case';

/**
 * The two previews and the answer read back (task 296; `architecture.md` §12.5.6's task-296 row (6)): each refuses where
 * its act would, before anything is counted.
 */
const LEAVING: RuleLeaving = { leavingRevision: 4, from: null, entering: { rules: [] } };
const FOUND = { id: null, reach: { organizations: 1, reports: 1 } };
const PUBLICATION = {
  family: RULE_FAMILY.APPLICABILITY,
  scope: 'vsme',
  payload: { rules: [] },
  validFrom: null,
  validTo: null,
  read: { revisions: [4], draftedAt: null },
  operatorId: 'operator-1',
};
const REVERSION = { family: RULE_FAMILY.APPLICABILITY, scope: 'vsme', revision: 4, operatorId: 'operator-1' };

const build = (leaving: RuleLeaving | null) => {
  const judgePublication = jest.fn<ReturnType<RulesChangeJudge['judgePublication']>, Parameters<RulesChangeJudge['judgePublication']>>(
    () => Promise.resolve(leaving),
  );
  const judge: RulesChangeJudge = { judgePublication, judgeRevert: () => Promise.resolve(leaving) };
  const find = jest.fn<ReturnType<ReachOfRules['find']>, Parameters<ReachOfRules['find']>>(() => Promise.resolve(FOUND));
  const reach = { find } as unknown as ReachOfRules;
  return { judgePublication, find, publication: new PreviewRulesPublication(judge, reach), reversion: new PreviewRulesReversion(judge, reach) };
};

describe('previewing a rules change', () => {
  it('finds a publication’s reach from the revision the store says it would replace', async () => {
    const { publication, find } = build(LEAVING);
    await expect(publication.execute(PUBLICATION)).resolves.toEqual(FOUND);
    expect(find).toHaveBeenCalledWith({ family: RULE_FAMILY.APPLICABILITY, scope: 'vsme', leaving: LEAVING, operatorId: 'operator-1' });
  });

  it('refuses a window the family cannot have, as the publication does, and judges nothing', async () => {
    const { publication, judgePublication, find } = build(LEAVING);
    await expect(publication.execute({ ...PUBLICATION, validFrom: '2027-01-01' })).rejects.toBeInstanceOf(RulesWindowUndatedError);
    expect(judgePublication).not.toHaveBeenCalled();
    expect(find).not.toHaveBeenCalled();
  });

  it('refuses a way back from a window’s first revision, and counts nothing', async () => {
    const { reversion, find } = build(null);
    await expect(reversion.execute(REVERSION)).rejects.toBeInstanceOf(RulesNothingToRevertError);
    expect(find).not.toHaveBeenCalled();
  });

  it('finds a way back’s reach as a publication’s of the revision before', async () => {
    const { reversion, find } = build(LEAVING);
    await expect(reversion.execute(REVERSION)).resolves.toEqual(FOUND);
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ leaving: LEAVING }));
  });

  it('refuses a count nobody asked for in words of its own, and answers one still being made', async () => {
    const reading = (answer: Awaited<ReturnType<ReadRulesReach['execute']>> | null) =>
      new ReadRulesReach({ ask: () => Promise.reject(new Error('not asked')), read: () => Promise.resolve(answer) }).execute({ id: 'count-1' });
    await expect(reading(null)).rejects.toBeInstanceOf(RulesReachUnknownError);
    await expect(reading({ id: 'count-1', reach: null })).resolves.toEqual({ id: 'count-1', reach: null });
  });
});
