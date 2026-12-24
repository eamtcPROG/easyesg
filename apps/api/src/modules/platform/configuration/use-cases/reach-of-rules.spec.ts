import type { RuleReachReads, ThresholdReachCounts } from '../interfaces/rules-reach.interface';
import { RULE_FAMILY } from '../models/rules-console.model';
import type { RuleLeaving } from '../models/rules-reach.model';
import { ReachOfRules } from './reach-of-rules';

/** Whom each family's change reaches (task 296): which count it is, and that a change taking nothing out reaches nobody. */
const OPERATOR = 'operator-1';
const LEAVING: RuleLeaving = { leavingRevision: 4, from: '2027-01-01', entering: { rules: ['proposed'] } };

const build = () => {
  const reads = {
    onFactorSet: jest.fn<ReturnType<RuleReachReads['onFactorSet']>, Parameters<RuleReachReads['onFactorSet']>>(() =>
      Promise.resolve({ organizations: 2, reports: 3 }),
    ),
    openReports: jest.fn<ReturnType<RuleReachReads['openReports']>, Parameters<RuleReachReads['openReports']>>(() =>
      Promise.resolve({ organizations: 7, reports: 9 }),
    ),
  };
  const thresholds = {
    ask: jest.fn<ReturnType<ThresholdReachCounts['ask']>, Parameters<ThresholdReachCounts['ask']>>(() => Promise.resolve('count-1')),
    read: jest.fn<ReturnType<ThresholdReachCounts['read']>, Parameters<ThresholdReachCounts['read']>>(() => Promise.resolve(null)),
  };
  return { reads, thresholds, reach: new ReachOfRules(reads, thresholds) };
};

describe('whom a rules change reaches', () => {
  it('counts a factor set’s in the request, by the revision leaving and the day it leaves', async () => {
    const { reads, reach } = build();
    const answer = await reach.find({ family: RULE_FAMILY.FACTOR_SET, scope: 'md', leaving: LEAVING, operatorId: OPERATOR });
    expect(answer).toEqual({ id: null, reach: { organizations: 2, reports: 3 } });
    expect(reads.onFactorSet).toHaveBeenCalledWith({ country: 'md', revision: 4, periodsFrom: '2027-01-01', requesterId: OPERATOR });
  });

  it('leaves a threshold’s to the worker, with the rules that would stand in place of the ones leaving', async () => {
    const { reads, thresholds, reach } = build();
    const answer = await reach.find({ family: RULE_FAMILY.APPLICABILITY, scope: 'vsme', leaving: LEAVING, operatorId: OPERATOR });
    expect(answer).toEqual({ id: 'count-1', reach: null });
    expect(thresholds.ask).toHaveBeenCalledWith({ standard: 'vsme', leavingRevision: 4, proposed: { rules: ['proposed'] } });
    expect(reads.openReports).not.toHaveBeenCalled();
  });

  it.each([RULE_FAMILY.FACTOR_SET, RULE_FAMILY.APPLICABILITY])(
    'answers nobody for a %s change that takes nothing out of force, and asks no one',
    async (family) => {
      const { reads, thresholds, reach } = build();
      const answer = await reach.find({ family, scope: 'md', leaving: null, operatorId: OPERATOR });
      expect(answer).toEqual({ id: null, reach: { organizations: 0, reports: 0 } });
      expect(reads.onFactorSet).not.toHaveBeenCalled();
      expect(thresholds.ask).not.toHaveBeenCalled();
    },
  );

  it.each([LEAVING, null])('counts every open report for the validation rules, whatever they replace', async (leaving) => {
    const { reads, reach } = build();
    const answer = await reach.find({ family: RULE_FAMILY.VALIDATION_RULES, scope: 'vsme', leaving, operatorId: OPERATOR });
    expect(answer).toEqual({ id: null, reach: { organizations: 7, reports: 9 } });
    expect(reads.openReports).toHaveBeenCalledWith({ requesterId: OPERATOR });
  });
});
